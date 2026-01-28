"""
NCP Instance Mapper
네이버 클라우드 플랫폼 인스턴스 타입 매핑 및 비용 계산 모듈
"""

import json
import os
import logging
from typing import Dict, List, Any, Optional
from dataclasses import dataclass

@dataclass
class NCPInstance:
    """NCP 인스턴스 정보"""
    instance_type: str
    vcpu: int
    memory_gb: float
    gpu_count: int
    gpu_type: str
    monthly_cost_krw: float
    category: str

@dataclass
class NCPCostAnalysis:
    """NCP 비용 분석 결과"""
    total_monthly_cost_krw: float
    total_annual_cost_krw: float
    instance_breakdown: List[Dict[str, Any]]
    cost_by_category: Dict[str, float]

class NCPInstanceMapper:
    """NCP 인스턴스 매핑 및 비용 계산 클래스"""
    
    def __init__(self):
        self.instances = self._load_ncp_instances()
        self.logger = logging.getLogger(__name__)
    
    def _load_ncp_instances(self) -> Dict[str, NCPInstance]:
        """NCP 인스턴스 데이터 로드"""
        try:
            config_path = os.path.join(os.path.dirname(__file__), '..', 'config', 'ncp_instances.json')
            with open(config_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
            
            instances = {}
            for instance_type, specs in data.items():
                instances[instance_type] = NCPInstance(
                    instance_type=instance_type,
                    vcpu=specs['vcpu'],
                    memory_gb=specs['memory_gb'],
                    gpu_count=specs.get('gpu_count', 0),
                    gpu_type=specs.get('gpu_type', ''),
                    monthly_cost_krw=specs['monthly_cost_krw'],
                    category=specs['category']
                )
            
            return instances
        except Exception as e:
            self.logger.error(f"NCP 인스턴스 데이터 로드 실패: {e}")
            return {}
    
    def find_best_match(self, required_vcpu: int, required_memory: float, 
                       gpu_required: bool = False, gpu_count: int = 0, server_role: str = "") -> Optional[NCPInstance]:
        """요구사항에 가장 적합한 NCP 인스턴스 찾기"""
        
        suitable_instances = []
        
        # DB 서버인지 확인
        is_database_server = "PostgreSQL" in server_role or "Database" in server_role
        
        for instance in self.instances.values():
            # 기본 요구사항 확인
            if instance.vcpu >= required_vcpu and instance.memory_gb >= required_memory:
                # GPU 요구사항 확인
                if gpu_required:
                    if instance.gpu_count >= gpu_count:
                        suitable_instances.append(instance)
                else:
                    # GPU가 필요없는 경우, GPU 인스턴스는 제외
                    if instance.gpu_count == 0:
                        # DB 서버는 Database 카테고리만, 일반 서버는 Database 카테고리 제외
                        if is_database_server:
                            if instance.category == "Database":
                                suitable_instances.append(instance)
                        else:
                            if instance.category != "Database":
                                suitable_instances.append(instance)
        
        if not suitable_instances:
            return None
        
        # 비용 효율성 기준으로 정렬 (비용 대비 성능)
        suitable_instances.sort(key=lambda x: x.monthly_cost_krw)
        
        return suitable_instances[0]
    
    def map_hardware_to_ncp(self, hardware_specs: List[Dict[str, Any]]) -> NCPCostAnalysis:
        """하드웨어 사양을 NCP 인스턴스로 매핑하고 비용 분석"""
        
        instance_breakdown = []
        cost_by_category = {}
        total_cost = 0.0
        
        for server in hardware_specs:
            server_role = server.get('server_role', 'Unknown')
            cpu_cores = server.get('cpu_cores', 0)
            ram_gb = server.get('ram_gb', 0)
            gpu_count = server.get('gpu_count', 0)
            quantity = server.get('quantity', 1)
            
            # GPU 서버인지 확인
            gpu_required = gpu_count > 0
            
            # 적합한 NCP 인스턴스 찾기
            ncp_instance = self.find_best_match(
                required_vcpu=cpu_cores,
                required_memory=ram_gb,
                gpu_required=gpu_required,
                gpu_count=gpu_count,
                server_role=server_role
            )
            
            if ncp_instance:
                monthly_cost = ncp_instance.monthly_cost_krw * quantity
                total_cost += monthly_cost
                
                # 카테고리별 비용 집계
                category = ncp_instance.category
                if category not in cost_by_category:
                    cost_by_category[category] = 0.0
                cost_by_category[category] += monthly_cost
                
                instance_breakdown.append({
                    'server_role': server_role,
                    'original_specs': {
                        'cpu_cores': cpu_cores,
                        'ram_gb': ram_gb,
                        'gpu_count': gpu_count
                    },
                    'ncp_instance': {
                        'instance_type': ncp_instance.instance_type,
                        'vcpu': ncp_instance.vcpu,
                        'memory_gb': ncp_instance.memory_gb,
                        'gpu_count': ncp_instance.gpu_count,
                        'gpu_type': ncp_instance.gpu_type
                    },
                    'quantity': quantity,
                    'monthly_cost_per_instance': ncp_instance.monthly_cost_krw,
                    'total_monthly_cost': monthly_cost,
                    'category': category
                })
            else:
                self.logger.warning(f"적합한 NCP 인스턴스를 찾을 수 없음: {server_role} (CPU: {cpu_cores}, RAM: {ram_gb}GB, GPU: {gpu_count})")
                
                # 매칭되지 않은 서버도 기록
                instance_breakdown.append({
                    'server_role': server_role,
                    'original_specs': {
                        'cpu_cores': cpu_cores,
                        'ram_gb': ram_gb,
                        'gpu_count': gpu_count
                    },
                    'ncp_instance': None,
                    'quantity': quantity,
                    'monthly_cost_per_instance': 0.0,
                    'total_monthly_cost': 0.0,
                    'category': 'Unmapped'
                })
        
        return NCPCostAnalysis(
            total_monthly_cost_krw=total_cost,
            total_annual_cost_krw=total_cost * 12,
            instance_breakdown=instance_breakdown,
            cost_by_category=cost_by_category
        )

def generate_ncp_cost_analysis(hardware_specs: List[Dict[str, Any]],
                                requirements: Optional[Dict[str, int]] = None) -> Dict[str, Any]:
    """
    하드웨어 사양에 대한 NCP 비용 분석 생성
    
    [advice from AI] 트래픽 비용 포함하도록 확장
    
    Args:
        hardware_specs: 하드웨어 사양 목록
        requirements: 채널 수 요구사항 (트래픽 비용 계산용)
    """
    mapper = NCPInstanceMapper()
    analysis = mapper.map_hardware_to_ncp(hardware_specs)
    
    result = {
        'total_monthly_cost_krw': analysis.total_monthly_cost_krw,
        'total_annual_cost_krw': analysis.total_annual_cost_krw,
        'instance_breakdown': analysis.instance_breakdown,
        'cost_by_category': analysis.cost_by_category,
        'currency': 'KRW',
        'analysis_date': '2026-01-28'
    }
    
    # [advice from AI] 트래픽 비용 추가 (requirements가 제공된 경우)
    if requirements:
        try:
            from models.traffic_calculator import generate_traffic_cost_analysis
            traffic_analysis = generate_traffic_cost_analysis(requirements)
            
            result['traffic_cost'] = traffic_analysis['ncp']
            result['traffic_detail'] = traffic_analysis['traffic']
            result['traffic_comparison'] = traffic_analysis['comparison']
            result['total_monthly_cost_krw'] += traffic_analysis['ncp']['total_monthly_krw']
            result['total_annual_cost_krw'] = result['total_monthly_cost_krw'] * 12
            
            logging.info(f"NCP 트래픽 비용 추가: ₩{traffic_analysis['ncp']['total_monthly_krw']:,.0f}/월")
        except Exception as e:
            logging.error(f"NCP 트래픽 비용 계산 실패: {e}")
    
    return result