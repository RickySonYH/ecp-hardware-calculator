from flask import Flask, render_template, request, jsonify, send_file, session
from models.calculator import ECPHardwareCalculator, asdict
from models.aws_mapper import generate_aws_cost_analysis
from models.ncp_mapper import generate_ncp_cost_analysis
from models.msp_calculator import generate_msp_cost_analysis
from utils.pdf_generator import HardwarePDFGenerator
import json
import logging
import os
import subprocess
import tempfile
import uuid
from datetime import datetime

# 로깅 설정
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)

app = Flask(__name__)
app.secret_key = 'ecp-ai-hardware-calculator-2024'

calculator = ECPHardwareCalculator()

@app.route('/')
def index():
    """메인 페이지 (출력 모드 지원)"""
    print_mode = request.args.get('print') == 'true'
    
    # 출력 모드일 때 계산 데이터 미리 로드
    calculation_data = None
    if print_mode:
        try:
            # 임시 파일에서 데이터 읽기
            temp_data_path = os.path.join(tempfile.gettempdir(), 'last_calculation.json')
            if os.path.exists(temp_data_path):
                with open(temp_data_path, 'r', encoding='utf-8') as f:
                    calculation_data = json.load(f)
                logging.info("출력 모드: 임시 파일에서 계산 데이터 로드 성공")
                logging.info(f"입력 데이터: {calculation_data.get('inputs', {})}")
            elif 'last_calculation' in session:
                calculation_data = session['last_calculation']
                logging.info("출력 모드: 세션에서 계산 데이터 로드 성공")
        except Exception as e:
            logging.error(f"출력 모드 데이터 로드 실패: {e}")
    
    return render_template('index.html', print_mode=print_mode, calculation_data=calculation_data)

@app.route('/settings')
def settings():
    """설정 관리 페이지"""
    return render_template('settings.html', 
                         service_specs=calculator.service_specs,
                         gpu_capacity=calculator.gpu_capacity,
                         correlation_matrix=calculator.correlation_matrix,
                         infrastructure=calculator.infrastructure)

@app.route('/api/calculate', methods=['POST'])
def api_calculate():
    """하드웨어 계산 API"""
    try:
        data = request.get_json()
        
        # 입력 데이터 구조: {"callbot": 30, "chatbot": 10, "advisor": 20, ...}
        requirements = data.get('requirements', {})
        gpu_type = data.get('gpu_type', 't4').lower()
        
        # 'auto'인 경우 기본값 't4'로 변경
        if gpu_type == 'auto':
            gpu_type = 't4'
        
        # 계산 수행
        resources, hardware_spec = calculator.calculate_hardware_requirements(requirements, gpu_type)
        gpu_comparisons = calculator.compare_gpu_options(requirements)
        
        # 실제 메모리 요구사항 계산
        actual_memory_gb = calculator._calculate_actual_memory_requirements(hardware_spec)
        
        # 서버 구성 상세 테이블 생성
        server_config_table = calculator.generate_server_config_table(hardware_spec)
        
        # 웹페이지 결과 로깅 (비교용)
        log_webpage_result(hardware_spec, requirements)
        
        # AWS 비용 분석 생성
        try:
            # 하드웨어 사양을 AWS 매핑용 형식으로 변환
            hardware_specs_for_aws = []
            
            # GPU 서버들 추가
            for server in hardware_spec.gpu_servers:
                hardware_specs_for_aws.append({
                    'server_role': server['type'],
                    'cpu_cores': server['cpu_cores'],
                    'ram_gb': server['ram_gb'],
                    'gpu_count': server.get('gpu_count', 1),
                    'quantity': server['count']
                })
            
            # CPU 서버들 추가
            for server in hardware_spec.cpu_servers:
                hardware_specs_for_aws.append({
                    'server_role': server['type'],
                    'cpu_cores': server['cpu_cores'],
                    'ram_gb': server['ram_gb'],
                    'gpu_count': 0,
                    'quantity': server['count']
                })
            
            # 인프라 서버들 추가
            for server in hardware_spec.infrastructure_servers:
                hardware_specs_for_aws.append({
                    'server_role': server['type'],
                    'cpu_cores': server['cpu_cores'],
                    'ram_gb': server['ram_gb'],
                    'gpu_count': 0,
                    'quantity': server['count']
                })
            
            # [advice from AI] 트래픽 비용 계산을 위해 requirements 전달
            aws_cost_analysis = generate_aws_cost_analysis(hardware_specs_for_aws, requirements)
            logging.info(f"AWS 비용 분석 완료: 총 월간 비용 ${aws_cost_analysis['total_monthly_cost_usd']:.2f} (트래픽 포함)")
            
        except Exception as e:
            logging.error(f"AWS 비용 분석 실패: {e}")
            aws_cost_analysis = None
        
        # NCP 비용 분석 생성
        try:
            # [advice from AI] 트래픽 비용 계산을 위해 requirements 전달
            ncp_cost_analysis = generate_ncp_cost_analysis(hardware_specs_for_aws, requirements)
            logging.info(f"NCP 비용 분석 완료: 총 월간 비용 ₩{ncp_cost_analysis['total_monthly_cost_krw']:,.0f} (트래픽 포함)")
            
        except Exception as e:
            logging.error(f"NCP 비용 분석 실패: {e}")
            ncp_cost_analysis = None
        
        # MSP 서비스 비용 계산 (모든 등급)
        msp_cost_analysis = None
        if aws_cost_analysis and ncp_cost_analysis:
            try:
                # 환율 적용하여 AWS 비용을 원화로 변환
                exchange_rate = 1350  # USD to KRW
                aws_monthly_krw = aws_cost_analysis['total_monthly_cost_usd'] * exchange_rate
                ncp_monthly_krw = ncp_cost_analysis['total_monthly_cost_krw']
                
                # 모든 MSP 등급의 비용 계산
                from models.msp_calculator import MSPCalculator
                msp_calculator = MSPCalculator()
                
                msp_cost_analysis = {
                    'aws_infrastructure_cost': aws_monthly_krw,
                    'ncp_infrastructure_cost': ncp_monthly_krw,
                    'exchange_rate': exchange_rate,
                    'aws_levels': {},
                    'ncp_levels': {}
                }
                
                # AWS 모든 등급 계산
                for level in ['economy', 'standard', 'premium']:
                    aws_analysis = msp_calculator.calculate_msp_costs(aws_monthly_krw, ncp_monthly_krw, level, 'standard')
                    msp_cost_analysis['aws_levels'][level] = {
                        'name': msp_calculator.msp_services['aws_managed_services'][level]['name'],
                        'percentage': msp_calculator.msp_services['aws_managed_services'][level]['percentage'],
                        'msp_cost': aws_analysis.aws_msp_cost,
                        'total_cost': aws_analysis.aws_total_cost,
                        'features': msp_calculator.msp_services['aws_managed_services'][level]['features']
                    }
                
                # NCP 모든 등급 계산
                for level in ['basic', 'standard', 'premium']:
                    ncp_analysis = msp_calculator.calculate_msp_costs(aws_monthly_krw, ncp_monthly_krw, 'standard', level)
                    msp_cost_analysis['ncp_levels'][level] = {
                        'name': msp_calculator.msp_services['ncp_managed_services'][level]['name'],
                        'percentage': msp_calculator.msp_services['ncp_managed_services'][level]['percentage'],
                        'msp_cost': ncp_analysis.ncp_msp_cost,
                        'total_cost': ncp_analysis.ncp_total_cost,
                        'features': msp_calculator.msp_services['ncp_managed_services'][level]['features']
                    }
                
                logging.info(f"MSP 전체 등급 비용 분석 완료")
                
            except Exception as e:
                logging.error(f"MSP 비용 분석 실패: {e}")
                msp_cost_analysis = None
        
        # PDF 생성용 상세 데이터 세션에 저장
        session['last_calculation'] = {
            'inputs': requirements,
            'resources': asdict(resources),
            'hardware_spec': asdict(hardware_spec),
            'detailed_servers': {
                'gpu_servers': hardware_spec.gpu_servers,
                'cpu_servers': hardware_spec.cpu_servers,
                'infrastructure_servers': hardware_spec.infrastructure_servers
            },
            'server_config_table': server_config_table,
            'gpu_type': gpu_type.upper(),
            'timestamp': datetime.now().isoformat(),
            'aws_cost_analysis': aws_cost_analysis,
            'ncp_cost_analysis': ncp_cost_analysis,
            'msp_cost_analysis': msp_cost_analysis
        }
        
        # 리소스에 실제 메모리 정보 추가
        resources_dict = asdict(resources)
        resources_dict['actual_memory_gb'] = actual_memory_gb
        
        response_data = {
            'success': True,
            'resources': resources_dict,
            'hardware_specification': asdict(hardware_spec),
            'gpu_comparisons': gpu_comparisons,
            'server_config_table': server_config_table,

        }
        
        # AWS 비용 분석이 성공한 경우에만 추가
        if aws_cost_analysis:
            response_data['aws_cost_analysis'] = aws_cost_analysis
        
        # NCP 비용 분석이 성공한 경우에만 추가
        if ncp_cost_analysis:
            response_data['ncp_cost_analysis'] = ncp_cost_analysis
        
        # MSP 비용 분석이 성공한 경우에만 추가
        if msp_cost_analysis:
            response_data['msp_cost_analysis'] = msp_cost_analysis
        
        # 세션에 계산 결과 저장 (PDF 생성용)
        calculation_data = {
            'resources': resources_dict,
            'hardware_spec': asdict(hardware_spec),
            'gpu_comparisons': gpu_comparisons,
            'server_config_table': server_config_table,
            'aws_cost_analysis': aws_cost_analysis,
            'ncp_cost_analysis': ncp_cost_analysis,
            'msp_cost_analysis': msp_cost_analysis,
            'inputs': {
                'projectTitle': data.get('projectTitle', 'ECP-AI 하드웨어 사양서'),
                'callbot': data.get('callbot', 0),
                'chatbot': data.get('chatbot', 0),
                'advisor': data.get('advisor', 0),
                'stt': data.get('stt', 0),
                'tts': data.get('tts', 0),
                'ta': data.get('ta', 0),
                'qa': data.get('qa', 0),
                'gpu_type': data.get('gpu_type', 'auto')
            }
        }
        
        session['last_calculation'] = calculation_data
        
        # 임시 파일에도 저장 (Playwright 접근용)
        temp_data_path = os.path.join(tempfile.gettempdir(), 'last_calculation.json')
        with open(temp_data_path, 'w', encoding='utf-8') as f:
            json.dump(calculation_data, f, ensure_ascii=False, indent=2)
        
        return jsonify(response_data)
        
    except Exception as e:
        return jsonify({'success': False, 'error': str(e)}), 400

@app.route('/api/settings/<setting_type>', methods=['GET', 'POST'])
def api_settings(setting_type):
    """설정 관리 API"""
    if request.method == 'GET':
        if setting_type == 'service_specs':
            return jsonify({'success': True, 'data': calculator.service_specs})
        elif setting_type == 'gpu_capacity':
            return jsonify({'success': True, 'data': calculator.gpu_capacity})
        elif setting_type == 'correlation_matrix':
            return jsonify({'success': True, 'data': calculator.correlation_matrix})
        elif setting_type == 'infrastructure':
            return jsonify({'success': True, 'data': calculator.infrastructure})
    
    elif request.method == 'POST':
        try:
            data = request.get_json()
            # 설정 업데이트 로직 (향후 구현)
            return jsonify({'success': True, 'message': '설정이 업데이트되었습니다.'})
        except Exception as e:
            return jsonify({'success': False, 'error': str(e)}), 400



@app.route('/api/generate-pdf', methods=['POST'])
def generate_pdf():
    """PDF 생성 API"""
    try:
        data = request.get_json()
        logging.info(f'PDF 생성 요청 데이터: {data}')
        
        # 입력값 추출 및 타입 변환
        raw_inputs = data.get('inputs', {})
        
        # 문자열 입력값을 정수로 변환 (더 강력한 검증)
        inputs = {}
        for key, value in raw_inputs.items():
            if key == 'gpu_type':
                inputs[key] = str(value) if value else 't4'  # GPU 타입은 문자열 유지
            else:
                try:
                    # 빈 문자열, None, 0 등을 모두 0으로 처리
                    if value is None or value == '' or value == '0':
                        inputs[key] = 0
                    else:
                        # 문자열을 정수로 변환
                        inputs[key] = int(float(value)) if isinstance(value, (int, float, str)) else 0
                except (ValueError, TypeError, AttributeError):
                    logging.warning(f'입력값 변환 실패 - {key}: {value} (타입: {type(value)})')
                    inputs[key] = 0
        
        logging.info(f'원본 입력값: {raw_inputs}')
        logging.info(f'변환된 입력값: {inputs}')
        logging.info(f'입력값 타입 확인: {[(k, type(v)) for k, v in inputs.items()]}')
        
        # 계산 실행 전 최종 검증
        try:
            resources, hardware_spec = calculator.calculate_hardware_requirements(inputs, inputs.get('gpu_type', 't4').lower())
        except Exception as calc_error:
            logging.error(f'계산 실행 오류: {calc_error}')
            logging.error(f'계산 입력값: {inputs}')
            raise Exception(f'하드웨어 계산 중 오류 발생: {calc_error}')
        logging.info(f'계산 완료 - resources: {type(resources)}, hardware_spec: {type(hardware_spec)}')
        
        server_config_table = calculator.generate_server_config_table(hardware_spec)
        logging.info(f'서버 구성 테이블 생성 완료: {len(server_config_table) if server_config_table else 0}개 항목')
        
        # PDF 생성을 위한 데이터 준비
        pdf_data = {
            'inputs': inputs,
            'resources': resources,
            'hardware_spec': hardware_spec,
            'server_config_table': server_config_table,
            'timestamp': datetime.now().strftime('%Y-%m-%d %H:%M:%S'),
            'gpu_type': inputs.get('gpu_type', 'T4').upper()
        }
        
        logging.info('PDF HTML 생성 시작')
        # PDF 생성 (간단한 HTML 형태로 반환)
        pdf_html = generate_pdf_html(pdf_data)
        logging.info('PDF HTML 생성 완료')
        
        return jsonify({
            'success': True,
            'pdf_html': pdf_html
        })
        
    except Exception as e:
        import traceback
        error_traceback = traceback.format_exc()
        logging.error(f'PDF 생성 오류 상세: {str(e)}')
        logging.error(f'오류 추적: {error_traceback}')
        return jsonify({
            'success': False,
            'error': f'PDF 생성 중 오류가 발생했습니다: {str(e)}',
            'traceback': error_traceback
        })

def generate_pdf_html(data):
    """PDF 생성을 위한 HTML 템플릿 생성"""
    
    # 안전한 데이터 추출 함수
    def safe_get(obj, key, default='-'):
        try:
            value = getattr(obj, key, default)
            if value is None:
                return default
            return str(value) if value != default else default
        except:
            return default
    
    def safe_get_dict(dict_obj, key, default='-'):
        try:
            value = dict_obj.get(key, default)
            if value is None:
                return default
            return str(value) if value != default else default
        except:
            return default
    
    # GPU 서버 정보
    gpu_servers_html = ""
    if hasattr(data['hardware_spec'], 'gpu_servers') and data['hardware_spec'].gpu_servers:
        for server in data['hardware_spec'].gpu_servers:
            gpu_servers_html += f"""
            <tr>
                <td>{safe_get_dict(server, 'type', '-')}</td>
                <td>{safe_get_dict(server, 'cpu_cores', '-')}</td>
                <td>{safe_get_dict(server, 'ram_gb', '-')}</td>
                <td>{safe_get_dict(server, 'count', '-')}</td>
                <td>{safe_get_dict(server, 'storage_nvme_tb', '-')} TB</td>
                <td>{safe_get_dict(server, 'gpu_type', '-')}</td>
                <td>{safe_get_dict(server, 'gpu_ram_gb', '-')}</td>
                <td>{safe_get_dict(server, 'gpu_per_server', '-')}</td>
            </tr>
            """
    
    # CPU 서버 정보
    cpu_servers_html = ""
    if hasattr(data['hardware_spec'], 'cpu_servers') and data['hardware_spec'].cpu_servers:
        for server in data['hardware_spec'].cpu_servers:
            cpu_servers_html += f"""
            <tr>
                <td>{safe_get_dict(server, 'type', '-')}</td>
                <td>{safe_get_dict(server, 'cpu_cores', '-')}</td>
                <td>{safe_get_dict(server, 'ram_gb', '-')}</td>
                <td>{safe_get_dict(server, 'count', '-')}</td>
                <td>{safe_get_dict(server, 'storage_ssd_tb', '-')} TB</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
            </tr>
            """
    
    # 인프라 서버 정보
    infra_servers_html = ""
    if hasattr(data['hardware_spec'], 'infrastructure_servers') and data['hardware_spec'].infrastructure_servers:
        for server in data['hardware_spec'].infrastructure_servers:
            infra_servers_html += f"""
            <tr>
                <td>{safe_get_dict(server, 'type', '-')}</td>
                <td>{safe_get_dict(server, 'cpu_cores', '-')}</td>
                <td>{safe_get_dict(server, 'ram_gb', '-')}</td>
                <td>{safe_get_dict(server, 'count', '-')}</td>
                <td>{safe_get_dict(server, 'storage_ssd_tb', '-')} TB</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
            </tr>
            """
    
    # 스토리지 서버 정보
    storage_servers_html = ""
    if hasattr(data['hardware_spec'], 'storage_servers') and data['hardware_spec'].storage_servers:
        for server in data['hardware_spec'].storage_servers:
            storage_servers_html += f"""
            <tr>
                <td>{safe_get_dict(server, 'type', '-')}</td>
                <td>{safe_get_dict(server, 'cpu_cores', '-')}</td>
                <td>{safe_get_dict(server, 'ram_gb', '-')}</td>
                <td>{safe_get_dict(server, 'count', '-')}</td>
                <td>{safe_get_dict(server, 'storage_raid10_tb', '-')} TB</td>
                <td>-</td>
                <td>-</td>
                <td>-</td>
            </tr>
            """
    
    # 리소스 요구사항 안전하게 추출 (더 강화된 안전성)
    try:
        gpu_total = str(getattr(data['resources'], 'gpu', {}).get('total', 0))
        cpu_total = str(getattr(data['resources'], 'cpu', {}).get('total', 0))
        memory_total = str(getattr(data['resources'], 'memory', {}).get('total', 0))
        network_total = str(getattr(data['resources'], 'network', {}).get('total', 0))
        storage_total = str(getattr(data['resources'], 'storage', {}).get('total', 0))
    except Exception as e:
        logging.error(f'리소스 추출 오류: {e}')
        gpu_total = '0'
        cpu_total = '0'
        memory_total = '0'
        network_total = '0'
        storage_total = '0'
    
    # 네트워크 요구사항 안전하게 추출
    try:
        network_req = str(getattr(data['hardware_spec'], 'network_requirements', '정보 없음'))
    except Exception as e:
        logging.error(f'네트워크 요구사항 추출 오류: {e}')
        network_req = '정보 없음'
    
    html = f"""
    <!DOCTYPE html>
    <html lang="ko">
    <head>
        <meta charset="UTF-8">
        <title>ECP-AI 하드웨어 사양서</title>
        <style>
            body {{ font-family: 'Malgun Gothic', Arial, sans-serif; margin: 20px; }}
            .header {{ background-color: #007bff; color: white; padding: 20px; text-align: center; margin-bottom: 30px; }}
            .section {{ margin-bottom: 30px; }}
            .section-title {{ background-color: #f8f9fa; padding: 10px; border-left: 5px solid #007bff; margin-bottom: 15px; }}
            .input-summary {{ background-color: #e9ecef; padding: 15px; border-radius: 5px; margin-bottom: 20px; }}
            .input-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }}
            .input-item {{ background-color: white; padding: 10px; border-radius: 3px; }}
            table {{ width: 100%; border-collapse: collapse; margin-bottom: 20px; }}
            th, td {{ border: 1px solid #ddd; padding: 8px; text-align: center; }}
            th {{ background-color: #f8f9fa; font-weight: bold; }}
            .resource-summary {{ background-color: #f8f9fa; padding: 15px; border-radius: 5px; }}
            .resource-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 15px; }}
            .resource-item {{ text-align: center; }}
            .resource-value {{ font-size: 1.2em; font-weight: bold; color: #007bff; }}
            .footer {{ text-align: center; margin-top: 50px; color: #666; font-size: 0.9em; }}
        </style>
    </head>
    <body>
        <div class="header">
            <h1>ECP-AI 하드웨어 사양서</h1>
            <p>생성일시: {data['timestamp']}</p>
        </div>
        
        <div class="section">
            <div class="section-title">
                <h2>입력된 서비스 요구사항</h2>
            </div>
            <div class="input-summary">
                <div class="input-grid">
                    <div class="input-item">
                        <strong>콜봇:</strong> {data['inputs'].get('callbot', '0')} 채널
                    </div>
                    <div class="input-item">
                        <strong>챗봇:</strong> {data['inputs'].get('chatbot', '0')} 채널
                    </div>
                    <div class="input-item">
                        <strong>어드바이저:</strong> {data['inputs'].get('advisor', '0')} 명
                    </div>
                    <div class="input-item">
                        <strong>STT:</strong> {data['inputs'].get('stt', '0')} 채널
                    </div>
                    <div class="input-item">
                        <strong>TTS:</strong> {data['inputs'].get('tts', '0')} 채널
                    </div>
                    <div class="input-item">
                        <strong>TA:</strong> {data['inputs'].get('ta', '0')} 명
                    </div>
                    <div class="input-item">
                        <strong>QA:</strong> {data['inputs'].get('qa', '0')} 명
                    </div>
                    <div class="input-item">
                        <strong>GPU 타입:</strong> {data['gpu_type']}
                    </div>
                </div>
            </div>
        </div>
        
        <div class="section">
            <div class="section-title">
                <h2>리소스 요구사항</h2>
            </div>
            <div class="resource-summary">
                <div class="resource-grid">
                    <div class="resource-item">
                        <div class="resource-value">{gpu_total}</div>
                        <div>GPU 요구</div>
                    </div>
                    <div class="resource-item">
                        <div class="resource-value">{cpu_total}</div>
                        <div>CPU 코어</div>
                    </div>
                    <div class="resource-item">
                        <div class="resource-value">{memory_total} GB</div>
                        <div>메모리</div>
                    </div>
                    <div class="resource-item">
                        <div class="resource-value">{network_total} Mbps</div>
                        <div>네트워크</div>
                    </div>
                    <div class="resource-item">
                        <div class="resource-value">{storage_total} TB</div>
                        <div>스토리지</div>
                    </div>
                </div>
            </div>
        </div>
        
        <div class="section">
            <div class="section-title">
                <h2>서버 구성 상세</h2>
            </div>
            <table>
                <thead>
                    <tr>
                        <th>서버 역할</th>
                        <th>vCPU (Core)</th>
                        <th>vRAM (GB)</th>
                        <th>수량 (서버)</th>
                        <th>스토리지</th>
                        <th>GPU 타입</th>
                        <th>GPU RAM (GB)</th>
                        <th>GPU 수량</th>
                    </tr>
                </thead>
                <tbody>
                    {gpu_servers_html}
                    {cpu_servers_html}
                    {infra_servers_html}
                    {storage_servers_html}
                </tbody>
            </table>
        </div>
        
        <div class="section">
            <div class="section-title">
                <h2>네트워크 요구사항</h2>
            </div>
            <p><strong>인터넷 대역폭:</strong> {network_req}</p>
        </div>
        
        <div class="footer">
            <p>본 문서는 ECP-AI 하드웨어 계산기를 통해 자동 생성되었습니다.</p>
        </div>
    </body>
    </html>
    """
    
    return html

@app.route('/api/generate-report-pdf', methods=['POST'])
def generate_report_pdf():
    """결과 데이터로 PDF 보고서 생성 (계산 재실행 없음)"""
    try:
        frontend_data = request.get_json()
        logging.info(f'PDF 보고서 생성 요청: {frontend_data.keys()}')
        
        # 세션에서 상세 계산 데이터 가져오기 (purpose 정보 포함)
        detailed_data = session.get('last_calculation')
        
        if detailed_data:
            # 세션의 상세 데이터와 프론트엔드 데이터를 결합
            logging.info('세션 데이터 사용 - 상세 purpose 정보 포함')
            
            # 프론트엔드에서 보낸 프로젝트 제목 사용
            project_title = frontend_data.get('inputs', {}).get('projectTitle', '')
            detailed_data['inputs']['projectTitle'] = project_title
            
            # 상세 서버 정보를 PDF 형식으로 변환
            enhanced_servers = []
            
            # GPU 서버
            for server in detailed_data['detailed_servers']['gpu_servers']:
                enhanced_servers.append({
                    'role': server['type'],
                    'cpu_cores': server['cpu_cores'],
                    'ram_gb': server['ram_gb'],
                    'quantity': server['count'],
                    'instance_storage_gb': int(server.get('storage_nvme_tb', 4.0) * 1000),
                    'gpu_type': server.get('gpu_per_server', 1) > 0 and 'T4' or '-',
                    'gpu_ram_gb': '16' if server.get('gpu_per_server', 1) > 0 else '-',
                    'gpu_quantity': server.get('gpu_per_server', '-'),
                    'purpose': server['purpose']  # 상세 설명 포함!
                })
            
            # CPU 서버
            for server in detailed_data['detailed_servers']['cpu_servers']:
                enhanced_servers.append({
                    'role': server['type'],
                    'cpu_cores': server['cpu_cores'],
                    'ram_gb': server['ram_gb'],
                    'quantity': server['count'],
                    'instance_storage_gb': int(server.get('storage_ssd_tb', 1.0) * 1000),
                    'gpu_type': '-',
                    'gpu_ram_gb': '-',
                    'gpu_quantity': '-',
                    'purpose': server['purpose']  # 상세 설명 포함!
                })
            
            # 인프라 서버
            for server in detailed_data['detailed_servers']['infrastructure_servers']:
                enhanced_servers.append({
                    'role': server['type'],
                    'cpu_cores': server['cpu_cores'],
                    'ram_gb': server['ram_gb'],
                    'quantity': server['count'],
                    'instance_storage_gb': int(server.get('storage_ssd_tb', 0.5) * 1000),
                    'gpu_type': '-',
                    'gpu_ram_gb': '-',
                    'gpu_quantity': '-',
                    'purpose': server['purpose']  # 상세 설명 포함!
                })
            
            # 강화된 데이터 구성
            enhanced_data = {
                'inputs': detailed_data['inputs'],
                'summary': frontend_data.get('summary', {}),
                'servers': enhanced_servers,
                'timestamp': frontend_data.get('timestamp', datetime.now().strftime('%Y-%m-%d %H:%M:%S'))
            }
            
            data_to_use = enhanced_data
        else:
            # 세션 데이터가 없으면 프론트엔드 데이터 사용 (기존 방식)
            logging.warning('세션 데이터 없음 - 프론트엔드 데이터 사용 (단순 정보)')
            data_to_use = frontend_data
        
        # PDF 생성기 초기화
        pdf_generator = HardwarePDFGenerator()
        
        # PDF 생성
        pdf_buffer = pdf_generator.generate_pdf_report(data_to_use)
        
        # 파일명 생성 (프로젝트 제목 반영)
        project_title = data_to_use.get('inputs', {}).get('projectTitle', '')
        timestamp = datetime.now().strftime('%Y%m%d_%H%M%S')
        
        if project_title and project_title.strip():
            # 특수문자 제거 및 파일명 정리
            clean_title = project_title.strip().replace(' ', '_').replace('[', '').replace(']', '')
            # 한글 및 특수문자 처리
            import re
            clean_title = re.sub(r'[<>:"/\\|?*]', '_', clean_title)
            filename = f'{clean_title}_{timestamp}.pdf'
        else:
            filename = f'ECP_Hardware_Report_{timestamp}.pdf'
        
        logging.info(f'PDF 보고서 생성 완료: {filename}')
        
        return send_file(
            pdf_buffer,
            as_attachment=True,
            download_name=filename,
            mimetype='application/pdf'
        )
        
    except Exception as e:
        logging.error(f'PDF 보고서 생성 오류: {str(e)}')
        return jsonify({
            'success': False,
            'error': f'PDF 생성 중 오류가 발생했습니다: {str(e)}'
        }), 500

def log_webpage_result(hardware_spec, requirements):
    """웹페이지 결과 로깅 (비교용)"""
    logging.info("=== 🌐 웹페이지 결과 로깅 시작 ===")
    
    # 입력값 로깅
    logging.info(f"📝 입력값: {requirements}")
    
    # GPU 서버 로깅
    logging.info("🖥️ GPU 서버:")
    for server in hardware_spec.gpu_servers:
        logging.info(f"  - {server['type']} x{server['count']}대: {server['purpose']}")
    
    # CPU 서버 로깅
    logging.info("💻 CPU 서버:")
    for server in hardware_spec.cpu_servers:
        logging.info(f"  - {server['type']} x{server['count']}대: {server['purpose']}")
    
    # 인프라 서버 로깅
    logging.info("🏗️ 인프라 서버:")
    for server in hardware_spec.infrastructure_servers:
        logging.info(f"  - {server['type']} x{server['count']}대: {server['purpose']}")
    
    logging.info("=== 🌐 웹페이지 결과 로깅 완료 ===\n")

@app.route('/api/generate-pdf-playwright', methods=['POST'])
def generate_pdf_playwright():
    """Playwright를 사용한 PDF 생성"""
    try:
        data = request.get_json()
        project_title = data.get('projectTitle', 'ECP-AI 하드웨어 사양서')
        
        # 현재 계산 결과가 있는지 확인
        if 'last_calculation' not in session:
            return jsonify({'success': False, 'error': '계산 결과가 없습니다. 먼저 하드웨어 계산을 실행해주세요.'}), 400
        
        # 임시 파일명 생성
        pdf_filename = f"{project_title.replace(' ', '_')}_{uuid.uuid4().hex[:8]}.pdf"
        temp_pdf_path = os.path.join(tempfile.gettempdir(), pdf_filename)
        
        # 현재 URL 구성 (출력 모드) - Docker 내부에서는 localhost:5000 사용
        # 세션 ID를 URL 파라미터로 전달
        import flask
        session_id = flask.session.get('_id', flask.session.sid if hasattr(flask.session, 'sid') else 'default')
        
        if request.headers.get('Host', '').startswith('localhost:5001'):
            # 외부에서 5001로 접근하지만 내부에서는 5000 사용
            print_url = f"http://localhost:5000/?print=true&session_id={session_id}"
        else:
            base_url = request.url_root.rstrip('/')
            print_url = f"{base_url}/?print=true&session_id={session_id}"
        
        # Node.js Playwright 스크립트 실행
        try:
            result = subprocess.run([
                'node', 'pdf_generator.js',
                print_url,
                temp_pdf_path,
                json.dumps({
                    'format': 'A3',
                    'landscape': True,
                    'printBackground': True
                })
            ], 
            cwd=os.path.dirname(__file__),
            capture_output=True, 
            text=True, 
            timeout=60
            )
            
            if result.returncode != 0:
                logging.error(f"Playwright PDF 생성 실패: {result.stderr}")
                return jsonify({'success': False, 'error': f'PDF 생성 실패: {result.stderr}'}), 500
            
            # 생성된 PDF 파일 확인
            if not os.path.exists(temp_pdf_path):
                return jsonify({'success': False, 'error': 'PDF 파일이 생성되지 않았습니다.'}), 500
            
            # PDF 파일 전송
            return send_file(
                temp_pdf_path,
                as_attachment=True,
                download_name=pdf_filename,
                mimetype='application/pdf'
            )
            
        except subprocess.TimeoutExpired:
            return jsonify({'success': False, 'error': 'PDF 생성 시간 초과 (60초)'}), 500
        except Exception as e:
            logging.error(f"Playwright 실행 오류: {e}")
            return jsonify({'success': False, 'error': f'PDF 생성 오류: {str(e)}'}), 500
        
    except Exception as e:
        logging.error(f"PDF 생성 요청 처리 오류: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/get-last-calculation', methods=['GET'])
def get_last_calculation():
    """마지막 계산 결과 조회 (출력 모드용)"""
    try:
        # 먼저 임시 파일에서 데이터 읽기 시도
        temp_data_path = os.path.join(tempfile.gettempdir(), 'last_calculation.json')
        calculation_data = None
        
        if os.path.exists(temp_data_path):
            try:
                with open(temp_data_path, 'r', encoding='utf-8') as f:
                    calculation_data = json.load(f)
                logging.info("임시 파일에서 계산 데이터 로드 성공")
            except Exception as e:
                logging.error(f"임시 파일 읽기 실패: {e}")
        
        # 임시 파일이 없으면 세션에서 시도
        if not calculation_data and 'last_calculation' in session:
            calculation_data = session['last_calculation']
            logging.info("세션에서 계산 데이터 로드 성공")
        
        if not calculation_data:
            return jsonify({'success': False, 'error': '계산 결과가 없습니다.'}), 404
        
        # 필요한 형태로 데이터 재구성
        response_data = {
            'success': True,
            'calculation_data': {
                'resources': calculation_data.get('resources'),
                'hardware_specification': calculation_data.get('hardware_spec'),
                'gpu_comparisons': calculation_data.get('gpu_comparisons'),
                'server_config_table': calculation_data.get('server_config_table'),
                'aws_cost_analysis': calculation_data.get('aws_cost_analysis'),
                'ncp_cost_analysis': calculation_data.get('ncp_cost_analysis'),
                'msp_cost_analysis': calculation_data.get('msp_cost_analysis'),
                'inputs': calculation_data.get('inputs')
            }
        }
        
        return jsonify(response_data)
        
    except Exception as e:
        logging.error(f"마지막 계산 결과 조회 오류: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

@app.route('/api/create-sample-projects', methods=['POST'])
def create_sample_projects():
    """11개 규모별 샘플 프로젝트 생성"""
    try:
        # 11개 규모별 샘플 프로젝트 데이터
        sample_projects = [
            {
                'id': int(datetime.now().timestamp() * 1000) + 1,
                'projectTitle': '50채널 미만 - 소규모 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 50,
                    'chatbot': 25,
                    'advisor': 25,
                    'stt': 0,
                    'tts': 0,
                    'ta': 25,
                    'qa': 25
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 2,
                'projectTitle': '100채널 미만 - 중소규모 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 50,
                    'chatbot': 50,
                    'advisor': 50,
                    'stt': 0,
                    'tts': 0,
                    'ta': 50,
                    'qa': 50
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 3,
                'projectTitle': '200채널 미만 - 중규모 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 50,
                    'chatbot': 100,
                    'advisor': 100,
                    'stt': 0,
                    'tts': 0,
                    'ta': 100,
                    'qa': 100
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 4,
                'projectTitle': '300채널 미만 - 중대규모 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 50,
                    'chatbot': 150,
                    'advisor': 150,
                    'stt': 0,
                    'tts': 0,
                    'ta': 150,
                    'qa': 150
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 5,
                'projectTitle': '400채널 미만 - 대규모 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 80,
                    'chatbot': 200,
                    'advisor': 200,
                    'stt': 0,
                    'tts': 0,
                    'ta': 200,
                    'qa': 200
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 6,
                'projectTitle': '500채널 미만 - 대형 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 100,
                    'chatbot': 250,
                    'advisor': 250,
                    'stt': 0,
                    'tts': 0,
                    'ta': 250,
                    'qa': 250
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 7,
                'projectTitle': '600채널 미만 - 초대형 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 120,
                    'chatbot': 300,
                    'advisor': 300,
                    'stt': 0,
                    'tts': 0,
                    'ta': 300,
                    'qa': 300
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 8,
                'projectTitle': '700채널 미만 - 엔터프라이즈 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 140,
                    'chatbot': 350,
                    'advisor': 350,
                    'stt': 0,
                    'tts': 0,
                    'ta': 350,
                    'qa': 350
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 9,
                'projectTitle': '800채널 미만 - 메가 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 160,
                    'chatbot': 400,
                    'advisor': 400,
                    'stt': 0,
                    'tts': 0,
                    'ta': 400,
                    'qa': 400
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 10,
                'projectTitle': '900채널 미만 - 기가 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 180,
                    'chatbot': 450,
                    'advisor': 450,
                    'stt': 0,
                    'tts': 0,
                    'ta': 450,
                    'qa': 450
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            },
            {
                'id': int(datetime.now().timestamp() * 1000) + 11,
                'projectTitle': '1000채널 미만 - 테라 ECP-AI 시스템',
                'createdAt': datetime.now().isoformat(),
                'quantities': {
                    'callbot': 200,
                    'chatbot': 500,
                    'advisor': 500,
                    'stt': 0,
                    'tts': 0,
                    'ta': 500,
                    'qa': 500
                },
                'pricing': {
                    'callbot': 150000,
                    'chatbot': 50000,
                    'advisor': 60000,
                    'ta': 30000,
                    'qa': 30000,
                    'stt': 30000,
                    'aicm': 50000,
                    'labor': 50000000
                }
            }
        ]
        
        return jsonify({
            'success': True,
            'projects': sample_projects,
            'message': '11개 규모별 샘플 프로젝트가 생성되었습니다.'
        })
        
    except Exception as e:
        logging.error(f"샘플 프로젝트 생성 오류: {e}")
        return jsonify({'success': False, 'error': str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
