// ECP-AI 하드웨어 계산기 설정 페이지 JavaScript

document.addEventListener('DOMContentLoaded', function() {
    // 탭 전환 이벤트 리스너
    const tabButtons = document.querySelectorAll('[data-bs-toggle="tab"]');
    tabButtons.forEach(button => {
        button.addEventListener('click', function(e) {
            const targetTab = e.target.getAttribute('data-bs-target');
            loadTabContent(targetTab);
        });
    });
    
    // 초기 탭 내용 로드
    loadTabContent('#service-specs');
});

// 탭 내용 로드
function loadTabContent(tabId) {
    const tabContent = document.querySelector(tabId);
    if (tabContent) {
        // 탭별 추가 기능 초기화
        switch(tabId) {
            case '#service-specs':
                initializeServiceSpecs();
                break;
            case '#gpu-capacity':
                initializeGPUCapacity();
                break;
            case '#correlation':
                initializeCorrelation();
                break;
            case '#infrastructure':
                initializeInfrastructure();
                break;
        }
    }
}

// 서비스 사양 초기화
function initializeServiceSpecs() {
    // 서비스별 처리량 계산기 추가
    addServiceCalculators();
}

// GPU 용량 초기화
function initializeGPUCapacity() {
    // GPU 성능 비교 차트 추가
    addGPUPerformanceChart();
}

// 상관관계 초기화
function initializeCorrelation() {
    // 의존성 시각화 추가
    addDependencyVisualization();
}

// 인프라 초기화
function initializeInfrastructure() {
    // 인프라 요구사항 계산기 추가
    addInfrastructureCalculator();
}

// 서비스별 처리량 계산기 추가
function addServiceCalculators() {
    const serviceSpecsTab = document.getElementById('service-specs');
    if (!serviceSpecsTab.querySelector('.service-calculator')) {
        const calculator = document.createElement('div');
        calculator.className = 'service-calculator mt-4';
        calculator.innerHTML = `
            <div class="card">
                <div class="card-header bg-light">
                    <h6 class="mb-0">
                        <i class="fas fa-calculator me-2"></i>서비스별 처리량 계산기
                    </h6>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">콜봇 채널 수</label>
                                <input type="number" class="form-control" id="calc_callbot" min="0" value="0">
                            </div>
                            <div class="mb-3">
                                <label class="form-label">챗봇 사용자 수</label>
                                <input type="number" class="form-control" id="calc_chatbot" min="0" value="0">
                            </div>
                            <div class="mb-3">
                                <label class="form-label">어드바이저 수</label>
                                <input type="number" class="form-control" id="calc_advisor" min="0" value="0">
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="alert alert-info">
                                <h6>일일 처리량 예상:</h6>
                                <div id="calc_results">
                                    <small class="text-muted">값을 입력하면 자동으로 계산됩니다.</small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        serviceSpecsTab.appendChild(calculator);
        
        // 계산 이벤트 리스너 추가
        const inputs = calculator.querySelectorAll('input');
        inputs.forEach(input => {
            input.addEventListener('input', calculateDailyProcessing);
        });
    }
}

// 일일 처리량 계산
function calculateDailyProcessing() {
    const callbot = parseInt(document.getElementById('calc_callbot').value) || 0;
    const chatbot = parseInt(document.getElementById('calc_chatbot').value) || 0;
    const advisor = parseInt(document.getElementById('calc_advisor').value) || 0;
    
    const results = document.getElementById('calc_results');
    
    if (callbot === 0 && chatbot === 0 && advisor === 0) {
        results.innerHTML = '<small class="text-muted">값을 입력하면 자동으로 계산됩니다.</small>';
        return;
    }
    
    const callbotCalls = callbot * 160; // 일일 160콜
    const chatbotSessions = chatbot * 2.4; // 일일 2.4세션
    const advisorConsultations = advisor * 160; // 일일 160상담
    
    const totalNLP = (callbot * 3200) + (chatbot * 28.8) + (advisor * 2400);
    const totalAICM = (callbot * 480) + (chatbot * 2.88) + (advisor * 1360);
    
    results.innerHTML = `
        <div class="row">
            <div class="col-6">
                <strong>콜봇:</strong> ${callbotCalls}콜/일<br>
                <strong>챗봇:</strong> ${chatbotSessions.toFixed(1)}세션/일<br>
                <strong>어드바이저:</strong> ${advisorConsultations}상담/일
            </div>
            <div class="col-6">
                <strong>NLP 쿼리:</strong> ${totalNLP.toLocaleString()}쿼리/일<br>
                <strong>AICM 검색:</strong> ${totalAICM.toLocaleString()}검색/일
            </div>
        </div>
    `;
}

// GPU 성능 비교 차트 추가
function addGPUPerformanceChart() {
    const gpuCapacityTab = document.getElementById('gpu-capacity');
    if (!gpuCapacityTab.querySelector('.gpu-performance-chart')) {
        const chartDiv = document.createElement('div');
        chartDiv.className = 'gpu-performance-chart mt-4';
        chartDiv.innerHTML = `
            <div class="card">
                <div class="card-header bg-light">
                    <h6 class="mb-0">
                        <i class="fas fa-chart-line me-2"></i>GPU 성능 비교
                    </h6>
                </div>
                <div class="card-body">
                    <canvas id="gpuPerformanceChart" width="400" height="200"></canvas>
                </div>
            </div>
        `;
        
        gpuCapacityTab.appendChild(chartDiv);
        
        // 차트 생성
        createGPUPerformanceChart();
    }
}

// GPU 성능 비교 차트 생성
function createGPUPerformanceChart() {
    const ctx = document.getElementById('gpuPerformanceChart');
    if (!ctx) return;
    
    const chart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: ['TTS (캐시)', 'NLP (초당)', 'AICM (검색)', '메모리 (GB)', '전력 효율'],
            datasets: [
                {
                    label: 'T4',
                    data: [50, 150, 100, 16, 1.43],
                    borderColor: 'rgba(54, 162, 235, 1)',
                    backgroundColor: 'rgba(54, 162, 235, 0.2)',
                    pointBackgroundColor: 'rgba(54, 162, 235, 1)'
                },
                {
                    label: 'V100',
                    data: [150, 450, 300, 32, 0.33],
                    borderColor: 'rgba(255, 99, 132, 1)',
                    backgroundColor: 'rgba(255, 99, 132, 0.2)',
                    pointBackgroundColor: 'rgba(255, 99, 132, 1)'
                },
                {
                    label: 'L40S',
                    data: [200, 600, 400, 48, 0.33],
                    borderColor: 'rgba(75, 192, 192, 1)',
                    backgroundColor: 'rgba(75, 192, 192, 0.2)',
                    pointBackgroundColor: 'rgba(75, 192, 192, 1)'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 600
                }
            },
            plugins: {
                title: {
                    display: true,
                    text: 'GPU별 성능 비교 (정규화됨)'
                }
            }
        }
    });
}

// 의존성 시각화 추가
function addDependencyVisualization() {
    const correlationTab = document.getElementById('correlation');
    if (!correlationTab.querySelector('.dependency-visualization')) {
        const vizDiv = document.createElement('div');
        vizDiv.className = 'dependency-visualization mt-4';
        vizDiv.innerHTML = `
            <div class="card">
                <div class="card-header bg-light">
                    <h6 class="mb-0">
                        <i class="fas fa-project-diagram me-2"></i>서비스 의존성 시각화
                    </h6>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-6">
                            <h6>직접 의존성</h6>
                            <div class="dependency-map">
                                <div class="service-node callbot">콜봇</div>
                                <div class="service-node stt">STT</div>
                                <div class="service-node tts">TTS</div>
                                <div class="service-node nlp">NLP</div>
                                <div class="service-node aicm">AICM</div>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <h6>부하 분포</h6>
                            <div class="load-distribution">
                                <div class="progress mb-2">
                                    <div class="progress-bar bg-primary" style="width: 85%">어드바이저 85%</div>
                                </div>
                                <div class="progress mb-2">
                                    <div class="progress-bar bg-success" style="width: 15%">콜봇 15%</div>
                                </div>
                                <div class="progress mb-2">
                                    <div class="progress-bar bg-info" style="width: 5%">챗봇 5%</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        correlationTab.appendChild(vizDiv);
        
        // CSS 스타일 추가
        addDependencyStyles();
    }
}

// 의존성 시각화 스타일 추가
function addDependencyStyles() {
    if (!document.getElementById('dependency-styles')) {
        const style = document.createElement('style');
        style.id = 'dependency-styles';
        style.textContent = `
            .dependency-map {
                position: relative;
                height: 200px;
                background: #f8f9fa;
                border-radius: 10px;
                padding: 20px;
            }
            .service-node {
                position: absolute;
                padding: 10px 15px;
                background: #007bff;
                color: white;
                border-radius: 20px;
                font-size: 12px;
                font-weight: bold;
            }
            .service-node.callbot { top: 20px; left: 20px; }
            .service-node.stt { top: 80px; left: 20px; }
            .service-node.tts { top: 140px; left: 20px; }
            .service-node.nlp { top: 50px; right: 20px; }
            .service-node.aicm { top: 110px; right: 20px; }
        `;
        document.head.appendChild(style);
    }
}

// 인프라 요구사항 계산기 추가
function addInfrastructureCalculator() {
    const infrastructureTab = document.getElementById('infrastructure');
    if (!infrastructureTab.querySelector('.infrastructure-calculator')) {
        const calculator = document.createElement('div');
        calculator.className = 'infrastructure-calculator mt-4';
        calculator.innerHTML = `
            <div class="card">
                <div class="card-header bg-light">
                    <h6 class="mb-0">
                        <i class="fas fa-calculator me-2"></i>인프라 요구사항 계산기
                    </h6>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-6">
                            <div class="mb-3">
                                <label class="form-label">총 서비스 부하</label>
                                <input type="number" class="form-control" id="calc_total_load" min="0" value="0">
                                <small class="text-muted">콜봇 + 챗봇 + 어드바이저 + 기타 서비스의 총합</small>
                            </div>
                            <button class="btn btn-primary" onclick="calculateInfrastructure()">계산</button>
                        </div>
                        <div class="col-md-6">
                            <div class="alert alert-info">
                                <h6>인프라 요구사항:</h6>
                                <div id="infra_results">
                                    <small class="text-muted">총 부하를 입력하고 계산 버튼을 클릭하세요.</small>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        infrastructureTab.appendChild(calculator);
    }
}

// 인프라 요구사항 계산
function calculateInfrastructure() {
    const totalLoad = parseInt(document.getElementById('calc_total_load').value) || 0;
    const results = document.getElementById('infra_results');
    
    if (totalLoad === 0) {
        results.innerHTML = '<small class="text-muted">총 부하를 입력하고 계산 버튼을 클릭하세요.</small>';
        return;
    }
    
    // 기본 인프라 요구사항 계산
    const nginx = 2 + (totalLoad * 0.1);
    const gateway = 4 + (totalLoad * 0.15);
    const db = 8 + (totalLoad * 0.2);
    const vectorDb = 6 + (totalLoad * 0.12);
    const auth = 3 + (totalLoad * 0.08);
    
    const totalCPU = nginx + gateway + db + vectorDb + auth;
    const totalRAM = Math.ceil(totalCPU * 4); // CPU 코어당 4GB RAM
    const totalStorage = Math.ceil(totalLoad * 2); // 부하당 2GB 스토리지
    
    results.innerHTML = `
        <div class="row">
            <div class="col-6">
                <strong>Nginx:</strong> ${nginx.toFixed(1)}코어<br>
                <strong>Gateway:</strong> ${gateway.toFixed(1)}코어<br>
                <strong>DB:</strong> ${db.toFixed(1)}코어
            </div>
            <div class="col-6">
                <strong>벡터DB:</strong> ${vectorDb.toFixed(1)}코어<br>
                <strong>인증:</strong> ${auth.toFixed(1)}코어<br>
                <strong>총 CPU:</strong> ${totalCPU.toFixed(1)}코어
            </div>
        </div>
        <hr>
        <div class="row">
            <div class="col-6">
                <strong>총 RAM:</strong> ${totalRAM}GB
            </div>
            <div class="col-6">
                <strong>총 스토리지:</strong> ${totalStorage}GB
            </div>
        </div>
    `;
}

// 설정 내보내기
function exportSettings(settingType) {
    fetch(`/api/settings/${settingType}`)
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `${settingType}_${new Date().toISOString().split('T')[0]}.json`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
                
                showAlert('success', '설정이 성공적으로 내보내졌습니다.');
            } else {
                showAlert('danger', '설정 내보내기에 실패했습니다.');
            }
        })
        .catch(error => {
            showAlert('danger', '오류가 발생했습니다: ' + error.message);
        });
}

// 설정 가져오기
function importSettings(settingType) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                try {
                    const data = JSON.parse(e.target.result);
                    // 여기서 설정 업데이트 API 호출
                    showAlert('success', '설정 파일을 성공적으로 읽었습니다.');
                } catch (error) {
                    showAlert('danger', '잘못된 JSON 파일입니다.');
                }
            };
            reader.readAsText(file);
        }
    };
    input.click();
}

// 알림 표시
function showAlert(type, message) {
    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} alert-dismissible fade show`;
    alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    const container = document.querySelector('.container');
    container.insertBefore(alertDiv, container.firstChild);
    
    // 5초 후 자동 제거
    setTimeout(() => {
        if (alertDiv.parentNode) {
            alertDiv.remove();
        }
    }, 5000);
}
