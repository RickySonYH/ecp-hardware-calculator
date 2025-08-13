"""
PDF 보고서 생성 유틸리티
계산 코드에 영향을 주지 않고 결과 데이터만으로 PDF 생성
"""

from reportlab.lib.pagesizes import A4, letter
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch, cm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.platypus.flowables import HRFlowable
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from datetime import datetime
import io
import os

class HardwarePDFGenerator:
    """하드웨어 사양 PDF 보고서 생성기"""
    
    def __init__(self):
        self.styles = getSampleStyleSheet()
        self._register_korean_fonts()
        self._setup_custom_styles()
    
    def _register_korean_fonts(self):
        """한글 폰트 등록"""
        try:
            # 나눔폰트 사용 (fonts-nanum 패키지로 설치됨)
            from reportlab.lib.fonts import addMapping
            
            # 나눔폰트 경로들 시도
            nanum_paths = [
                '/usr/share/fonts/truetype/nanum/NanumGothic.ttf',
                '/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf',
                '/usr/share/fonts/truetype/nanum/NanumGothic-Bold.ttf'
            ]
            
            # 나눔폰트 등록 시도
            if os.path.exists('/usr/share/fonts/truetype/nanum/NanumGothic.ttf'):
                pdfmetrics.registerFont(TTFont('NanumGothic', '/usr/share/fonts/truetype/nanum/NanumGothic.ttf'))
                
                # Bold 폰트 찾기
                if os.path.exists('/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf'):
                    pdfmetrics.registerFont(TTFont('NanumGothic-Bold', '/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf'))
                elif os.path.exists('/usr/share/fonts/truetype/nanum/NanumGothic-Bold.ttf'):
                    pdfmetrics.registerFont(TTFont('NanumGothic-Bold', '/usr/share/fonts/truetype/nanum/NanumGothic-Bold.ttf'))
                else:
                    pdfmetrics.registerFont(TTFont('NanumGothic-Bold', '/usr/share/fonts/truetype/nanum/NanumGothic.ttf'))
                
                # 폰트 매핑
                addMapping('NanumGothic', 0, 0, 'NanumGothic')
                addMapping('NanumGothic', 1, 0, 'NanumGothic-Bold')
                
                self.korean_font = 'NanumGothic'
                self.korean_font_bold = 'NanumGothic-Bold'
                print("✅ 나눔폰트 등록 성공")
                
            else:
                raise FileNotFoundError("나눔폰트를 찾을 수 없습니다")
            
        except Exception as e:
            print(f"❌ 한글 폰트 등록 실패: {e}")
            print("🔄 Helvetica 폴백 사용")
            # 폴백: 기본 폰트 사용
            self.korean_font = 'Helvetica'
            self.korean_font_bold = 'Helvetica-Bold'
    
    def _setup_custom_styles(self):
        """커스텀 스타일 설정 (웹페이지와 유사한 디자인)"""
        # 웹페이지 색상 정의 (Bootstrap Primary 색상)
        primary_color = colors.Color(0.0784, 0.4431, 0.8039)  # #1366CC (Bootstrap Primary)
        light_blue = colors.Color(0.8588, 0.9294, 1.0)       # #DBE9FF (연한 파란색)
        dark_gray = colors.Color(0.2, 0.2, 0.2)              # #333333 (진한 회색)
        light_gray = colors.Color(0.9, 0.9, 0.9)             # #E6E6E6 (연한 회색)
        
        # 메인 제목 스타일 (웹페이지 헤더와 유사)
        self.styles.add(ParagraphStyle(
            name='MainTitle',
            parent=self.styles['Title'],
            fontName=self.korean_font_bold,
            fontSize=28,
            spaceAfter=20,
            alignment=TA_CENTER,
            textColor=primary_color,
            borderWidth=2,
            borderColor=primary_color,
            borderPadding=10
        ))
        
        # 프로젝트 제목 스타일
        self.styles.add(ParagraphStyle(
            name='ProjectTitle',
            parent=self.styles['Title'],
            fontName=self.korean_font_bold,
            fontSize=20,
            spaceAfter=15,
            alignment=TA_CENTER,
            textColor=dark_gray
        ))
        
        # 섹션 제목 스타일 (카드 헤더와 유사)
        self.styles.add(ParagraphStyle(
            name='SectionTitle',
            parent=self.styles['Heading1'],
            fontName=self.korean_font_bold,
            fontSize=16,
            spaceAfter=12,
            spaceBefore=20,
            textColor=primary_color,
            borderWidth=1,
            borderColor=primary_color,
            borderPadding=8,
            backColor=light_blue
        ))
        
        # 서브 제목 스타일
        self.styles.add(ParagraphStyle(
            name='SubTitle',
            parent=self.styles['Heading2'],
            fontName=self.korean_font_bold,
            fontSize=14,
            spaceAfter=10,
            spaceBefore=15,
            textColor=primary_color
        ))
        
        # 본문 스타일
        self.styles.add(ParagraphStyle(
            name='CustomBody',
            parent=self.styles['Normal'],
            fontName=self.korean_font,
            fontSize=11,
            spaceAfter=6,
            textColor=dark_gray,
            leading=16
        ))
        
        # 우측 정렬 스타일 (날짜/시간용)
        self.styles.add(ParagraphStyle(
            name='RightAlign',
            parent=self.styles['Normal'],
            fontName=self.korean_font,
            fontSize=10,
            alignment=TA_RIGHT,
            textColor=colors.grey,
            spaceAfter=20
        ))
        
        # 강조 텍스트 스타일
        self.styles.add(ParagraphStyle(
            name='Highlight',
            parent=self.styles['Normal'],
            fontName=self.korean_font_bold,
            fontSize=12,
            textColor=primary_color,
            spaceAfter=8
        ))
    
    def generate_pdf_report(self, data):
        """PDF 보고서 생성"""
        # PDF 내용 로깅 (비교용)
        self._log_pdf_content(data)
        
        # 메모리 버퍼에 PDF 생성
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=2*cm,
            leftMargin=2*cm,
            topMargin=2*cm,
            bottomMargin=2*cm
        )
        
        # 콘텐츠 구성
        story = []
        
        # 1. 표지
        story.extend(self._create_cover_page(data))
        
        # 2. 입력 요약
        story.extend(self._create_input_summary(data))
        
        # 3. 하드웨어 요약
        story.extend(self._create_hardware_summary(data))
        
        # 4. 상세 서버 구성
        story.extend(self._create_detailed_servers(data))
        
        # 5. 네트워크 및 기타 요구사항
        story.extend(self._create_network_requirements(data))
        
        # PDF 빌드
        doc.build(story)
        buffer.seek(0)
        
        return buffer
    
    def _log_pdf_content(self, data):
        """PDF 내용 로깅 (비교용)"""
        import logging
        
        logging.info("=== 📄 PDF 보고서 내용 로깅 시작 ===")
        
        # 입력값 로깅
        inputs = data.get('inputs', {})
        logging.info(f"📝 입력값: {inputs}")
        
        # 서버 정보 로깅
        servers = data.get('servers', [])
        
        # GPU 서버 필터링 및 로깅
        gpu_servers = [s for s in servers if s.get('gpu_type', '-') != '-']
        logging.info("🖥️ GPU 서버:")
        for server in gpu_servers:
            purpose = server.get('purpose', f"GPU {server.get('gpu_type', 'Unknown')}")
            logging.info(f"  - {server['role']} x{server['quantity']}대: {purpose}")
        
        # CPU 서버 필터링 및 로깅 (GPU가 없고 인프라가 아닌 서버)
        cpu_servers = [s for s in servers if s.get('gpu_type', '-') == '-' and 
                      ('STT' in s['role'] or 'TA' in s['role'] or 'QA' in s['role'])]
        logging.info("💻 CPU 서버:")
        for server in cpu_servers:
            purpose = server.get('purpose', f"CPU {server['cpu_cores']}코어")
            logging.info(f"  - {server['role']} x{server['quantity']}대: {purpose}")
        
        # 인프라 서버 필터링 및 로깅
        infra_servers = [s for s in servers if s.get('gpu_type', '-') == '-' and 
                        ('Nginx' in s['role'] or 'Gateway' in s['role'] or 'PostgreSQL' in s['role'] or 
                         'VectorDB' in s['role'] or 'Auth' in s['role'])]
        logging.info("🏗️ 인프라 서버:")
        for server in infra_servers:
            purpose = server.get('purpose', f"CPU {server['cpu_cores']}코어")
            logging.info(f"  - {server['role']} x{server['quantity']}대: {purpose}")
        
        logging.info("=== 📄 PDF 보고서 내용 로깅 완료 ===\n")
    
    def _create_cover_page(self, data):
        """표지 생성 (웹페이지와 유사한 디자인)"""
        story = []
        
        # 메인 제목 (아이콘 포함)
        story.append(Paragraph("🔧 ECP-AI 통합 하드웨어 사양서", self.styles['MainTitle']))
        story.append(Spacer(1, 20))
        
        # 프로젝트 제목 (사용자 입력)
        project_title = data.get('inputs', {}).get('projectTitle', '').strip()
        if project_title:
            story.append(Paragraph(project_title, self.styles['ProjectTitle']))
            story.append(Spacer(1, 30))
        else:
            story.append(Spacer(1, 10))
        
        # 생성 정보 (아이콘 포함)
        timestamp = data.get('timestamp', datetime.now().strftime('%Y년 %m월 %d일 %H:%M'))
        story.append(Paragraph(f"📅 생성일시: {timestamp}", self.styles['RightAlign']))
        story.append(Spacer(1, 40))
        
        # 구분선
        story.append(HRFlowable(width="100%", thickness=2, lineCap='round', color=colors.Color(0.0784, 0.4431, 0.8039)))
        story.append(Spacer(1, 30))
        
        # 개요 (웹페이지 카드 스타일)
        story.append(Paragraph("📋 문서 개요", self.styles['SubTitle']))
        overview_text = """
        <b>본 문서는 ECP-AI 시스템의 하드웨어 요구사항을 종합 분석하여 최적화된 서버 구성을 제안합니다.</b><br/><br/>
        
        ✅ <b>분석 범위:</b> CPU, GPU, 메모리, 스토리지, 네트워크 요구사항<br/>
        ✅ <b>계산 기준:</b> 입력된 채널 수 및 서비스 요구사항<br/>  
        ✅ <b>최적화:</b> 성능과 비용 효율성을 고려한 서버 구성<br/>
        ✅ <b>확장성:</b> 향후 확장 가능성을 고려한 여유 사양
        """
        story.append(Paragraph(overview_text, self.styles['CustomBody']))
        
        story.append(PageBreak())
        return story
    
    def _create_input_summary(self, data):
        """입력 요약 생성"""
        story = []
        
        story.append(Paragraph("1. 입력 요구사항", self.styles['SectionTitle']))
        
        inputs = data.get('inputs', {})
        
        # 입력 데이터 테이블
        input_data = [
            ['서비스', '채널 수', '설명'],
            ['콜봇', f"{inputs.get('callbot', 0):,}개", '음성 통화 서비스'],
            ['챗봇', f"{inputs.get('chatbot', 0):,}개", '텍스트 채팅 서비스'],
            ['어드바이저', f"{inputs.get('advisor', 0):,}개", '상담 지원 서비스'],
            ['독립 STT', f"{inputs.get('stt', 0):,}개", '음성 인식 전용'],
            ['독립 TTS', f"{inputs.get('tts', 0):,}개", '음성 합성 전용'],
            ['TA', f"{inputs.get('ta', 0):,}개", '텍스트 분석 서비스'],
            ['QA', f"{inputs.get('qa', 0):,}개", '품질 보증 서비스']
        ]
        
        input_table = Table(input_data, colWidths=[4*cm, 3*cm, 6*cm])
        input_table.setStyle(TableStyle([
            # 헤더 스타일 (Bootstrap Primary 색상)
            ('BACKGROUND', (0, 0), (-1, 0), colors.Color(0.0784, 0.4431, 0.8039)),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), self.korean_font_bold),
            ('FONTNAME', (0, 1), (-1, -1), self.korean_font),
            ('FONTSIZE', (0, 0), (-1, 0), 12),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            
            # 데이터 행 스타일 (웹페이지와 유사)
            ('BACKGROUND', (0, 1), (-1, -1), colors.Color(0.98, 0.98, 0.98)),
            ('FONTSIZE', (0, 1), (-1, -1), 10),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.Color(0.95, 0.95, 0.95)]),
            
            # 테두리 (부드러운 스타일)
            ('GRID', (0, 0), (-1, -1), 0.5, colors.Color(0.8, 0.8, 0.8)),
            ('LINEBELOW', (0, 0), (-1, 0), 2, colors.Color(0.0784, 0.4431, 0.8039)),
            
            # 패딩
            ('LEFTPADDING', (0, 0), (-1, -1), 8),
            ('RIGHTPADDING', (0, 0), (-1, -1), 8),
            ('TOPPADDING', (0, 1), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 6)
        ]))
        
        story.append(input_table)
        story.append(Spacer(1, 20))
        
        # GPU 타입
        gpu_type = inputs.get('gpu_type', 'T4').upper()
        story.append(Paragraph(f"선택된 GPU 타입: <b>{gpu_type}</b>", self.styles['CustomBody']))
        
        story.append(Spacer(1, 30))
        return story
    
    def _create_hardware_summary(self, data):
        """하드웨어 요약 생성"""
        story = []
        
        story.append(Paragraph("2. 권장 하드웨어 구성 요약", self.styles['SectionTitle']))
        
        summary = data.get('summary', {})
        
        # 요약 데이터 테이블
        summary_data = [
            ['구분', '수량', '비고'],
            ['총 서버 수', f"{summary.get('total_servers', 0):,}대", '모든 서버 포함'],
            ['총 CPU 코어', f"{summary.get('total_cpu', 0):,}코어", 'vCPU 기준'],
            ['총 GPU 수', f"{summary.get('total_gpu', 0):,}개", 'T4/V100/L40S 포함'],
            ['총 메모리', f"{summary.get('total_memory', 0):,}GB", 'RAM 기준'],
            ['총 스토리지', f"{summary.get('total_storage', 0):,.1f}TB", 'SSD/NVMe 포함'],
            ['네트워크', '기가비트 인터넷', '1Gbps 이상 권장']
        ]
        
        summary_table = Table(summary_data, colWidths=[4*cm, 4*cm, 5*cm])
        summary_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.darkgreen),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), self.korean_font_bold),
            ('FONTNAME', (0, 1), (-1, -1), self.korean_font),
            ('FONTSIZE', (0, 0), (-1, 0), 12),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.lightcyan),
            ('GRID', (0, 0), (-1, -1), 1, colors.black),
            ('FONTSIZE', (0, 1), (-1, -1), 10),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey])
        ]))
        
        story.append(summary_table)
        story.append(Spacer(1, 30))
        return story
    
    def _create_detailed_servers(self, data):
        """상세 서버 구성 생성"""
        story = []
        
        story.append(Paragraph("3. 상세 서버 구성", self.styles['SectionTitle']))
        
        servers = data.get('servers', [])
        
        if not servers:
            story.append(Paragraph("서버 구성 데이터가 없습니다.", self.styles['CustomBody']))
            return story
        
        # GPU 서버 섹션
        gpu_servers = [s for s in servers if s.get('gpu_type', '-') != '-']
        if gpu_servers:
            story.append(Paragraph("3.1 AI 처리 서버 (GPU)", self.styles['SubTitle']))
            story.append(self._create_server_table(gpu_servers, include_gpu=True))
            story.append(Spacer(1, 20))
        
        # CPU 서버 섹션
        cpu_servers = [s for s in servers if s.get('gpu_type', '-') == '-' and 
                      not any(infra in s.get('role', '') for infra in ['Nginx', 'API Gateway', 'PostgreSQL', 'VectorDB', 'Auth Service'])]
        if cpu_servers:
            story.append(Paragraph("3.2 CPU 처리 서버", self.styles['SubTitle']))
            story.append(self._create_server_table(cpu_servers, include_gpu=False))
            story.append(Spacer(1, 20))
        
        # 인프라 서버 섹션
        infra_servers = [s for s in servers if 
                        any(infra in s.get('role', '') for infra in ['Nginx', 'API Gateway', 'PostgreSQL', 'VectorDB', 'Auth Service'])]
        if infra_servers:
            story.append(Paragraph("3.3 인프라 서버", self.styles['SubTitle']))
            story.append(self._create_server_table(infra_servers, include_gpu=False))
            story.append(Spacer(1, 20))
        
        return story
    
    def _create_server_table(self, servers, include_gpu=False):
        """서버 테이블 생성"""
        if include_gpu:
            headers = ['서버 역할', 'CPU\n(코어)', 'RAM\n(GB)', '수량\n(대)', 'GPU\n타입', 'GPU\nRAM', 'GPU\n수량', '스토리지\n(GB)']
            col_widths = [3.5*cm, 1.5*cm, 1.5*cm, 1.2*cm, 1.3*cm, 1.3*cm, 1.2*cm, 1.8*cm]
        else:
            headers = ['서버 역할', 'CPU\n(코어)', 'RAM\n(GB)', '수량\n(대)', '스토리지\n(GB)']
            col_widths = [5*cm, 2*cm, 2*cm, 2*cm, 2.5*cm]
        
        table_data = [headers]
        
        for server in servers:
            if include_gpu:
                row = [
                    server.get('role', ''),
                    str(server.get('cpu_cores', 0)),
                    str(server.get('ram_gb', 0)),
                    str(server.get('quantity', 0)),
                    server.get('gpu_type', '-'),
                    f"{server.get('gpu_ram_gb', 0)}GB" if server.get('gpu_ram_gb', 0) != '-' else '-',
                    str(server.get('gpu_quantity', 0)) if server.get('gpu_quantity', 0) != '-' else '-',
                    f"{server.get('instance_storage_gb', 0):,}"
                ]
            else:
                row = [
                    server.get('role', ''),
                    str(server.get('cpu_cores', 0)),
                    str(server.get('ram_gb', 0)),
                    str(server.get('quantity', 0)),
                    f"{server.get('instance_storage_gb', 0):,}"
                ]
            table_data.append(row)
        
        table = Table(table_data, colWidths=col_widths)
        table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.darkblue),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTNAME', (0, 0), (-1, 0), self.korean_font_bold),
            ('FONTNAME', (0, 1), (-1, -1), self.korean_font),
            ('FONTSIZE', (0, 0), (-1, 0), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('BACKGROUND', (0, 1), (-1, -1), colors.beige),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.black),
            ('FONTSIZE', (0, 1), (-1, -1), 9),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.lightgrey]),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE')
        ]))
        
        return table
    
    def _create_network_requirements(self, data):
        """네트워크 및 기타 요구사항"""
        story = []
        
        story.append(Paragraph("4. 네트워크 및 기타 요구사항", self.styles['SectionTitle']))
        
        requirements = [
            "• 네트워크: 기가비트 인터넷 (1Gbps 이상) 권장",
            "• 전원: 무정전 전원공급장치(UPS) 필수",
            "• 냉각: 데이터센터급 냉각 시스템 필요",
            "• 보안: 방화벽 및 침입탐지시스템 구축",
            "• 백업: 정기적인 데이터 백업 체계 구축",
            "• 모니터링: 24/7 시스템 모니터링 체계 필요"
        ]
        
        for req in requirements:
            story.append(Paragraph(req, self.styles['CustomBody']))
        
        story.append(Spacer(1, 30))
        
        # 면책사항
        story.append(Paragraph("면책사항", self.styles['SubTitle']))
        disclaimer = """
        본 하드웨어 사양서는 입력된 요구사항을 바탕으로 한 권장사항입니다.
        실제 구축 시에는 환경적 요인, 예산, 확장성 등을 고려하여 
        전문가와 상담 후 최종 결정하시기 바랍니다.
        """
        story.append(Paragraph(disclaimer, self.styles['CustomBody']))
        
        return story
