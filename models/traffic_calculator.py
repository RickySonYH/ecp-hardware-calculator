"""
Traffic Cost Calculator
AICC 및 회의록 솔루션 트래픽 비용 계산 모듈

[advice from AI] AICC_Traffic_Cost_Analysis.md 문서 기반으로 작성됨
- 코덱: G.711 (가장 비싼 코덱, 양방향 1.30 MB/분)
- 녹취 비율: 100% (최대 비용 기준)
- STT 스트리밍 배수: 1.5배
"""

import logging
from typing import Dict, Any, Optional
from dataclasses import dataclass, asdict

logger = logging.getLogger(__name__)


@dataclass
class TrafficParameters:
    """트래픽 계산 파라미터"""
    # [advice from AI] 기본값은 가장 비싼 시나리오 기준
    codec: str = "G.711"  # 가장 비싼 코덱
    codec_mb_per_min: float = 0.65  # G.711 단방향 MB/분
    codec_mb_per_min_bidirectional: float = 1.30  # G.711 양방향 MB/분
    
    calls_per_day_per_agent: int = 150  # 상담원 1인당 일평균 통화건수
    avg_call_duration_min: float = 4.0  # 평균 통화시간 (분)
    work_days_per_month: int = 22  # 월 근무일수
    
    stt_streaming_multiplier: float = 1.5  # 실시간 STT 스트리밍 배수
    recording_download_ratio: float = 1.0  # 녹취 다운로드 비율 (100%)
    
    exchange_rate: float = 1350.0  # USD to KRW 환율


@dataclass
class AWSTrafficPricing:
    """AWS 서울 리전 트래픽 요금 (ap-northeast-2)"""
    # [advice from AI] 2026-01 기준 AWS 요금
    free_tier_gb: float = 100.0  # 월 무료 제공량
    
    # 데이터 전송 요금 (USD/GB)
    data_transfer_0_10tb: float = 0.126
    data_transfer_10_50tb: float = 0.122
    data_transfer_50_150tb: float = 0.117
    data_transfer_150tb_plus: float = 0.108
    
    # NAT Gateway 요금
    nat_gateway_per_gb: float = 0.059  # USD/GB
    nat_gateway_per_hour: float = 0.059  # USD/시간
    nat_gateway_hours_per_month: int = 730  # 월 시간
    
    # ALB 요금
    alb_per_gb: float = 0.008  # USD/GB


@dataclass
class NCPTrafficPricing:
    """NCP 트래픽 요금"""
    # [advice from AI] 2026-01 기준 NCP 요금
    # 기본 제공 트래픽 (서버 메모리 기준)
    free_tier_8gb_memory: float = 500.0  # GB (8GB 이하 서버)
    free_tier_16gb_memory: float = 1024.0  # GB (16GB 이상 서버)
    
    # 초과 트래픽 요금 (KRW/GB)
    data_transfer_1_3tb: float = 100.0
    data_transfer_3_5tb: float = 90.0
    data_transfer_5tb_plus: float = 80.0
    
    # NAT Gateway 요금
    nat_gateway_per_gb: float = 60.0  # KRW/GB
    nat_gateway_per_hour: float = 56.0  # KRW/시간
    nat_gateway_hours_per_month: int = 730  # 월 시간
    
    # Load Balancer 요금
    lb_per_gb: float = 50.0  # KRW/GB


@dataclass
class TrafficAnalysis:
    """트래픽 분석 결과"""
    # 트래픽량 (GB)
    voice_traffic_gb: float  # 기본 음성 트래픽
    stt_additional_traffic_gb: float  # STT 추가 트래픽
    recording_download_gb: float  # 녹취 다운로드
    total_outbound_gb: float  # 총 아웃바운드 트래픽
    
    # 비용 상세 (AWS)
    aws_data_transfer_usd: float
    aws_nat_gateway_usd: float
    aws_alb_usd: float
    aws_total_monthly_usd: float
    aws_total_monthly_krw: float
    
    # 비용 상세 (NCP)
    ncp_data_transfer_krw: float
    ncp_nat_gateway_krw: float
    ncp_lb_krw: float
    ncp_total_monthly_krw: float
    
    # 비교
    cost_difference_krw: float
    recommended_csp: str
    savings_percentage: float


class TrafficCostCalculator:
    """AICC 트래픽 비용 계산기"""
    
    def __init__(self, params: Optional[TrafficParameters] = None):
        """
        트래픽 비용 계산기 초기화
        
        Args:
            params: 트래픽 계산 파라미터 (기본값: G.711, 100% 녹취)
        """
        self.params = params or TrafficParameters()
        self.aws_pricing = AWSTrafficPricing()
        self.ncp_pricing = NCPTrafficPricing()
        
        logger.info(f"TrafficCostCalculator 초기화: 코덱={self.params.codec}, "
                   f"녹취비율={self.params.recording_download_ratio * 100}%")
    
    def calculate_monthly_traffic(self, requirements: Dict[str, int]) -> Dict[str, float]:
        """
        월간 트래픽량 계산
        
        [advice from AI] 채널 수 기반 트래픽 계산
        - 콜봇: 1채널 = 1상담원 역할 (음성 통화)
        - 어드바이저: 1명당 2채널 STT (양방향 음성 인식)
        - 독립 STT: 음성 스트리밍만 (녹취 없음)
        
        Args:
            requirements: {"callbot": 30, "advisor": 20, "stt": 10, ...}
            
        Returns:
            트래픽 상세 정보
        """
        callbot_channels = requirements.get('callbot', 0)
        advisor_count = requirements.get('advisor', 0)
        standalone_stt = requirements.get('stt', 0)
        
        # 콜봇 트래픽 계산 (VoIP 음성 통화)
        callbot_monthly_calls = (
            callbot_channels * 
            self.params.calls_per_day_per_agent * 
            self.params.work_days_per_month
        )
        callbot_voice_mb = (
            callbot_monthly_calls * 
            self.params.avg_call_duration_min * 
            self.params.codec_mb_per_min_bidirectional
        )
        callbot_voice_gb = callbot_voice_mb / 1024
        
        # 어드바이저 트래픽 계산 (상담원 지원)
        advisor_monthly_calls = (
            advisor_count * 
            self.params.calls_per_day_per_agent * 
            self.params.work_days_per_month
        )
        advisor_voice_mb = (
            advisor_monthly_calls * 
            self.params.avg_call_duration_min * 
            self.params.codec_mb_per_min_bidirectional
        )
        advisor_voice_gb = advisor_voice_mb / 1024
        
        # 기본 음성 트래픽
        total_voice_traffic_gb = callbot_voice_gb + advisor_voice_gb
        
        # STT 추가 트래픽 (실시간 스트리밍)
        # [advice from AI] STT 1.5배 = 기본 트래픽의 0.5배 추가
        stt_channels = callbot_channels + (advisor_count * 2) + standalone_stt
        stt_additional_gb = total_voice_traffic_gb * (self.params.stt_streaming_multiplier - 1)
        
        # 독립 STT 트래픽 (녹취 없이 스트리밍만)
        if standalone_stt > 0:
            standalone_stt_monthly_minutes = (
                standalone_stt * 
                self.params.calls_per_day_per_agent * 
                self.params.work_days_per_month *
                self.params.avg_call_duration_min
            )
            standalone_stt_gb = (standalone_stt_monthly_minutes * self.params.codec_mb_per_min) / 1024
            stt_additional_gb += standalone_stt_gb * self.params.stt_streaming_multiplier
        
        # 녹취 다운로드 트래픽 (100%)
        recording_download_gb = total_voice_traffic_gb * self.params.recording_download_ratio
        
        # 총 아웃바운드 트래픽
        total_outbound_gb = total_voice_traffic_gb + stt_additional_gb + recording_download_gb
        
        return {
            'callbot_channels': callbot_channels,
            'advisor_count': advisor_count,
            'stt_channels': stt_channels,
            'monthly_calls': callbot_monthly_calls + advisor_monthly_calls,
            'voice_traffic_gb': round(total_voice_traffic_gb, 2),
            'stt_additional_gb': round(stt_additional_gb, 2),
            'recording_download_gb': round(recording_download_gb, 2),
            'total_outbound_gb': round(total_outbound_gb, 2)
        }
    
    def calculate_aws_traffic_cost(self, traffic_gb: float) -> Dict[str, float]:
        """
        AWS 트래픽 비용 계산
        
        [advice from AI] AWS 서울 리전 요금 적용
        - 무료 티어: 100GB
        - 볼륨 할인 적용
        - NAT Gateway 비용 포함
        
        Args:
            traffic_gb: 총 아웃바운드 트래픽 (GB)
            
        Returns:
            AWS 비용 상세
        """
        # 무료 티어 차감
        billable_gb = max(0, traffic_gb - self.aws_pricing.free_tier_gb)
        
        # 데이터 전송 비용 (볼륨 할인 적용)
        data_transfer_cost = 0.0
        remaining_gb = billable_gb
        
        # 0-10TB 구간
        tier1_gb = min(remaining_gb, 10240)  # 10TB = 10240GB
        data_transfer_cost += tier1_gb * self.aws_pricing.data_transfer_0_10tb
        remaining_gb -= tier1_gb
        
        # 10-50TB 구간
        if remaining_gb > 0:
            tier2_gb = min(remaining_gb, 40960)  # 40TB
            data_transfer_cost += tier2_gb * self.aws_pricing.data_transfer_10_50tb
            remaining_gb -= tier2_gb
        
        # 50-150TB 구간
        if remaining_gb > 0:
            tier3_gb = min(remaining_gb, 102400)  # 100TB
            data_transfer_cost += tier3_gb * self.aws_pricing.data_transfer_50_150tb
            remaining_gb -= tier3_gb
        
        # 150TB 초과
        if remaining_gb > 0:
            data_transfer_cost += remaining_gb * self.aws_pricing.data_transfer_150tb_plus
        
        # NAT Gateway 비용
        nat_gateway_processing = traffic_gb * self.aws_pricing.nat_gateway_per_gb
        nat_gateway_hourly = (
            self.aws_pricing.nat_gateway_per_hour * 
            self.aws_pricing.nat_gateway_hours_per_month
        )
        nat_gateway_total = nat_gateway_processing + nat_gateway_hourly
        
        # ALB 비용
        alb_cost = traffic_gb * self.aws_pricing.alb_per_gb
        
        # 총 비용
        total_usd = data_transfer_cost + nat_gateway_total + alb_cost
        total_krw = total_usd * self.params.exchange_rate
        
        return {
            'billable_gb': round(billable_gb, 2),
            'data_transfer_usd': round(data_transfer_cost, 2),
            'nat_gateway_usd': round(nat_gateway_total, 2),
            'alb_usd': round(alb_cost, 2),
            'total_monthly_usd': round(total_usd, 2),
            'total_monthly_krw': round(total_krw, 0)
        }
    
    def calculate_ncp_traffic_cost(self, traffic_gb: float, server_memory_gb: int = 16) -> Dict[str, float]:
        """
        NCP 트래픽 비용 계산
        
        [advice from AI] NCP 요금 적용
        - 기본 제공: 500GB (8GB 이하) / 1TB (16GB 이상)
        - 볼륨 할인 적용
        - NAT Gateway 비용 포함
        
        Args:
            traffic_gb: 총 아웃바운드 트래픽 (GB)
            server_memory_gb: 서버 메모리 (기본 16GB)
            
        Returns:
            NCP 비용 상세
        """
        # 기본 제공량 결정
        if server_memory_gb >= 16:
            free_tier = self.ncp_pricing.free_tier_16gb_memory
        else:
            free_tier = self.ncp_pricing.free_tier_8gb_memory
        
        # 기본 제공 차감
        billable_gb = max(0, traffic_gb - free_tier)
        
        # 데이터 전송 비용 (볼륨 할인 적용)
        data_transfer_cost = 0.0
        remaining_gb = billable_gb
        
        # 1-3TB 구간
        tier1_gb = min(remaining_gb, 2048)  # 2TB (3TB - 1TB 기본)
        data_transfer_cost += tier1_gb * self.ncp_pricing.data_transfer_1_3tb
        remaining_gb -= tier1_gb
        
        # 3-5TB 구간
        if remaining_gb > 0:
            tier2_gb = min(remaining_gb, 2048)  # 2TB
            data_transfer_cost += tier2_gb * self.ncp_pricing.data_transfer_3_5tb
            remaining_gb -= tier2_gb
        
        # 5TB 초과
        if remaining_gb > 0:
            data_transfer_cost += remaining_gb * self.ncp_pricing.data_transfer_5tb_plus
        
        # NAT Gateway 비용
        nat_gateway_processing = traffic_gb * self.ncp_pricing.nat_gateway_per_gb
        nat_gateway_hourly = (
            self.ncp_pricing.nat_gateway_per_hour * 
            self.ncp_pricing.nat_gateway_hours_per_month
        )
        nat_gateway_total = nat_gateway_processing + nat_gateway_hourly
        
        # Load Balancer 비용
        lb_cost = traffic_gb * self.ncp_pricing.lb_per_gb
        
        # 총 비용
        total_krw = data_transfer_cost + nat_gateway_total + lb_cost
        
        return {
            'free_tier_gb': free_tier,
            'billable_gb': round(billable_gb, 2),
            'data_transfer_krw': round(data_transfer_cost, 0),
            'nat_gateway_krw': round(nat_gateway_total, 0),
            'lb_krw': round(lb_cost, 0),
            'total_monthly_krw': round(total_krw, 0)
        }
    
    def analyze_traffic_cost(self, requirements: Dict[str, int]) -> TrafficAnalysis:
        """
        종합 트래픽 비용 분석
        
        [advice from AI] AWS vs NCP 비용 비교 분석
        
        Args:
            requirements: {"callbot": 30, "advisor": 20, ...}
            
        Returns:
            TrafficAnalysis 객체
        """
        # 트래픽량 계산
        traffic = self.calculate_monthly_traffic(requirements)
        total_gb = traffic['total_outbound_gb']
        
        # AWS 비용 계산
        aws_cost = self.calculate_aws_traffic_cost(total_gb)
        
        # NCP 비용 계산 (16GB 이상 서버 기준)
        ncp_cost = self.calculate_ncp_traffic_cost(total_gb, server_memory_gb=16)
        
        # 비용 비교
        cost_diff = aws_cost['total_monthly_krw'] - ncp_cost['total_monthly_krw']
        
        # 권장 CSP 결정
        if cost_diff > 0:
            recommended = 'NCP'
            savings_pct = (cost_diff / aws_cost['total_monthly_krw'] * 100) if aws_cost['total_monthly_krw'] > 0 else 0
        else:
            recommended = 'AWS'
            savings_pct = (abs(cost_diff) / ncp_cost['total_monthly_krw'] * 100) if ncp_cost['total_monthly_krw'] > 0 else 0
        
        return TrafficAnalysis(
            voice_traffic_gb=traffic['voice_traffic_gb'],
            stt_additional_traffic_gb=traffic['stt_additional_gb'],
            recording_download_gb=traffic['recording_download_gb'],
            total_outbound_gb=traffic['total_outbound_gb'],
            
            aws_data_transfer_usd=aws_cost['data_transfer_usd'],
            aws_nat_gateway_usd=aws_cost['nat_gateway_usd'],
            aws_alb_usd=aws_cost['alb_usd'],
            aws_total_monthly_usd=aws_cost['total_monthly_usd'],
            aws_total_monthly_krw=aws_cost['total_monthly_krw'],
            
            ncp_data_transfer_krw=ncp_cost['data_transfer_krw'],
            ncp_nat_gateway_krw=ncp_cost['nat_gateway_krw'],
            ncp_lb_krw=ncp_cost['lb_krw'],
            ncp_total_monthly_krw=ncp_cost['total_monthly_krw'],
            
            cost_difference_krw=cost_diff,
            recommended_csp=recommended,
            savings_percentage=round(savings_pct, 1)
        )


def generate_traffic_cost_analysis(requirements: Dict[str, int]) -> Dict[str, Any]:
    """
    트래픽 비용 분석 생성 (외부 호출용)
    
    [advice from AI] app.py에서 호출하는 진입점 함수
    
    Args:
        requirements: {"callbot": 30, "chatbot": 10, "advisor": 20, ...}
        
    Returns:
        트래픽 비용 분석 결과 딕셔너리
    """
    calculator = TrafficCostCalculator()
    analysis = calculator.analyze_traffic_cost(requirements)
    
    # 트래픽 상세 정보
    traffic_detail = calculator.calculate_monthly_traffic(requirements)
    
    return {
        'parameters': {
            'codec': calculator.params.codec,
            'codec_mb_per_min': calculator.params.codec_mb_per_min_bidirectional,
            'stt_multiplier': calculator.params.stt_streaming_multiplier,
            'recording_ratio': calculator.params.recording_download_ratio,
            'exchange_rate': calculator.params.exchange_rate
        },
        'traffic': {
            'monthly_calls': traffic_detail['monthly_calls'],
            'voice_traffic_gb': analysis.voice_traffic_gb,
            'stt_additional_gb': analysis.stt_additional_traffic_gb,
            'recording_download_gb': analysis.recording_download_gb,
            'total_outbound_gb': analysis.total_outbound_gb
        },
        'aws': {
            'data_transfer_usd': analysis.aws_data_transfer_usd,
            'nat_gateway_usd': analysis.aws_nat_gateway_usd,
            'alb_usd': analysis.aws_alb_usd,
            'total_monthly_usd': analysis.aws_total_monthly_usd,
            'total_monthly_krw': analysis.aws_total_monthly_krw
        },
        'ncp': {
            'data_transfer_krw': analysis.ncp_data_transfer_krw,
            'nat_gateway_krw': analysis.ncp_nat_gateway_krw,
            'lb_krw': analysis.ncp_lb_krw,
            'total_monthly_krw': analysis.ncp_total_monthly_krw
        },
        'comparison': {
            'cost_difference_krw': analysis.cost_difference_krw,
            'recommended_csp': analysis.recommended_csp,
            'savings_percentage': analysis.savings_percentage
        }
    }
