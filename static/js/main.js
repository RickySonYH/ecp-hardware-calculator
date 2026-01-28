// ECP-AI 하드웨어 계산기 메인 JavaScript

let gpuComparisonChart = null;

document.addEventListener('DOMContentLoaded', function() {
    // 폼 제출 이벤트 리스너
    const form = document.getElementById('calculationForm');
    form.addEventListener('submit', handleFormSubmit);
    
    // 입력 필드 변경 이벤트 리스너 (실시간 계산)
    const inputs = form.querySelectorAll('input[type="number"]');
    inputs.forEach(input => {
        input.addEventListener('input', debounce(handleInputChange, 500));
    });
});

// 폼 제출 처리
async function handleFormSubmit(event) {
    event.preventDefault();
    
    const formData = new FormData(event.target);
    const requirements = {};
    
    // 메인 서비스 데이터 수집
    requirements.callbot = parseInt(formData.get('callbot')) || 0;
    requirements.chatbot = parseInt(formData.get('chatbot')) || 0;
    requirements.advisor = parseInt(formData.get('advisor')) || 0;
    
    // 지원 서비스 데이터 수집
    requirements.stt = parseInt(formData.get('stt')) || 0;
    requirements.tts = parseInt(formData.get('tts')) || 0;
    requirements.ta = parseInt(formData.get('ta')) || 0;
    requirements.qa = parseInt(formData.get('qa')) || 0;
    
    // GPU 타입 선택 (자동)
    const gpuType = 'auto';
    
    // 결과 영역 표시
    showResults();
    showLoading();
    
    try {
        const response = await fetch('/api/calculate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                requirements: requirements,
                gpu_type: gpuType
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            hideLoading();
            displayResults(data);
        } else {
            hideLoading();
            showError(data.error);
        }
    } catch (error) {
        hideLoading();
        showError('계산 중 오류가 발생했습니다: ' + error.message);
    }
}

// 입력값 요약 표시
function displayInputSummary() {
    const inputs = {
        callbot: document.getElementById('callbot').value || '0',
        chatbot: document.getElementById('chatbot').value || '0',
        advisor: document.getElementById('advisor').value || '0',
        stt: document.getElementById('stt').value || '0',
        tts: document.getElementById('tts').value || '0',
        ta: document.getElementById('ta').value || '0',
        qa: document.getElementById('qa').value || '0',
        gpu_type: 'auto',
        // 수주단가 정보
        pricing: {
            callbot: parseInt(document.getElementById('priceCallbot').value) || 0,
            chatbot: parseInt(document.getElementById('priceChatbot').value) || 0,
            advisor: parseInt(document.getElementById('priceAdvisor').value) || 0,
            ta: parseInt(document.getElementById('priceTA').value) || 0,
            qa: parseInt(document.getElementById('priceQA').value) || 0,
            stt: parseInt(document.getElementById('priceSTT').value) || 0,
            aicm: parseInt(document.getElementById('priceAICM').value) || 0
        }
    };
    
    // 입력값 요약 표시 (요소가 존재하는 경우에만)
    const inputElements = ['inputCallbot', 'inputChatbot', 'inputAdvisor', 'inputSTT', 'inputTTS', 'inputTA', 'inputQA', 'inputGPUType'];
    const inputValues = [inputs.callbot, inputs.chatbot, inputs.advisor, inputs.stt, inputs.tts, inputs.ta, inputs.qa, inputs.gpu_type];
    
    inputElements.forEach((elementId, index) => {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = inputValues[index];
        }
    });
    
    // 입력값 요약 섹션 표시
    const inputSummary = document.getElementById('inputSummary');
    if (inputSummary) {
        inputSummary.style.display = 'block';
    }
}

// 입력 변경 처리 (실시간 계산)
function handleInputChange() {
    // 입력값이 변경되면 결과 영역 숨김
    const results = document.getElementById('results');
    if (results.style.display !== 'none') {
        results.style.display = 'none';
    }
}

// 결과 영역 표시
function showResults() {
    const results = document.getElementById('results');
    results.style.display = 'block';
    results.scrollIntoView({ behavior: 'smooth' });
}

// 로딩 표시
function showLoading() {
    document.getElementById('loading').style.display = 'block';
    document.getElementById('resultsContent').style.display = 'none';
}

// 로딩 숨김
function hideLoading() {
    document.getElementById('loading').style.display = 'none';
    document.getElementById('resultsContent').style.display = 'block';
}

// 결과 표시
function displayResults(data) {
    console.log('=== displayResults 함수 시작 ===');
    console.log('DEBUG: 전체 데이터:', data);
    console.log('DEBUG: data 타입:', typeof data);
    console.log('DEBUG: data 키들:', Object.keys(data));
    
    // 입력값 요약 표시
    displayInputSummary();
    
    // GPU 비교 차트 생성
    createGPUComparisonChart(data.gpu_comparisons);
    
    // 리소스 요구사항 표시
    displayResourceRequirements(data.resources);
    
    // 하드웨어 사양 표시
    displayHardwareSpecification(data.hardware_specification);
    
    // 서버 구성 상세 테이블 표시
    console.log('🔍 server_config_table 데이터 분석:');
    console.log('DEBUG: server_config_table 값:', data.server_config_table);
    console.log('DEBUG: server_config_table 타입:', typeof data.server_config_table);
    console.log('DEBUG: server_config_table 길이:', data.server_config_table ? data.server_config_table.length : 'undefined');
    
    if (data.server_config_table) {
        console.log('✅ server_config_table 존재함');
        displayServerConfigTable(data.server_config_table);
    } else {
        console.error('❌ server_config_table이 data에 없습니다!');
        console.log('DEBUG: data 전체 구조:', JSON.stringify(data, null, 2));
    }
    

    // 수익성 분석 표시 (수주단가 기본값이 있으므로 항상 표시)
    displayProfitabilityAnalysis(data);
    
    // 여분 사양 분석 표시
    displaySurplusAnalysis(data);
    
    // 통합 클라우드 비용 분석 표시
    if (data.aws_cost_analysis || data.ncp_cost_analysis) {
        displayCloudCostComparison(data.aws_cost_analysis, data.ncp_cost_analysis, data.msp_cost_analysis);
    }
    
    // PDF 다운로드 버튼 표시
    const pdfBtn = document.getElementById('pdfDownloadBtn');
    if (pdfBtn) {
        pdfBtn.style.display = 'inline-block';
    }
    
    console.log('=== displayResults 함수 완료 ===');
}

// GPU 비교 차트 생성
function createGPUComparisonChart(gpuComparisons) {
    const ctx = document.getElementById('gpuComparisonChart').getContext('2d');
    
    // 기존 차트 제거
    if (gpuComparisonChart) {
        gpuComparisonChart.destroy();
    }
    
    const labels = ['T4', 'V100', 'L40S'];
    const gpuCounts = [
        gpuComparisons.t4.gpu_count,
        gpuComparisons.v100.gpu_count,
        gpuComparisons.l40s.gpu_count
    ];
    const serverCounts = [
        gpuComparisons.t4.server_count,
        gpuComparisons.v100.server_count,
        gpuComparisons.l40s.server_count
    ];
    
    gpuComparisonChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'GPU 개수',
                    data: gpuCounts,
                    backgroundColor: 'rgba(54, 162, 235, 0.8)',
                    borderColor: 'rgba(54, 162, 235, 1)',
                    borderWidth: 1
                },
                {
                    label: '서버 개수',
                    data: serverCounts,
                    backgroundColor: 'rgba(255, 99, 132, 0.8)',
                    borderColor: 'rgba(255, 99, 132, 1)',
                    borderWidth: 1
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    title: {
                        display: true,
                        text: '개수'
                    }
                }
            },
            plugins: {
                title: {
                    display: true,
                    text: 'GPU 옵션별 비교'
                },
                legend: {
                    position: 'top'
                }
            }
        }
    });
}

// 리소스 요구사항 표시
function displayResourceRequirements(resources) {
    // GPU 요구사항
    const gpuDiv = document.getElementById('gpuRequirements');
    gpuDiv.innerHTML = `
        <div class="row">
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">TTS GPU</h6>
                    <h4 class="text-success">${resources.gpu.tts.toFixed(1)}</h4>
                </div>
            </div>
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">NLP GPU</h6>
                    <h4 class="text-info">${resources.gpu.nlp.toFixed(1)}</h4>
                </div>
            </div>
        </div>
        <hr>
        <div class="row">
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">AICM GPU</h6>
                    <h4 class="text-warning">${resources.gpu.aicm.toFixed(1)}</h4>
                </div>
            </div>
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">총 GPU</h4>
                    <h4 class="text-primary">${resources.gpu.total.toFixed(1)}</h4>
                </div>
            </div>
        </div>
        <hr>
        <div class="row">
            <div class="col-12">
                <div class="text-center">
                    <h6 class="text-muted">총 VRAM</h6>
                    <h4 class="text-danger">${(resources.gpu.total * 16).toFixed(0)} GB</h4>
                    <small class="text-muted">T4 기준 16GB × ${resources.gpu.total.toFixed(1)} GPU</small>
                </div>
            </div>
        </div>
    `;
    
    // CPU 요구사항
    const cpuDiv = document.getElementById('cpuRequirements');
    cpuDiv.innerHTML = `
        <div class="row">
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">STT CPU</h6>
                    <h4 class="text-success">${resources.cpu.stt.toFixed(1)}</h4>
                </div>
            </div>
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">TA CPU</h6>
                    <h4 class="text-info">${resources.cpu.ta.toFixed(1)}</h4>
                </div>
            </div>
        </div>
        <hr>
        <div class="row">
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">QA CPU</h6>
                    <h4 class="text-warning">${resources.cpu.qa.toFixed(1)}</h4>
                </div>
            </div>
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">인프라 CPU</h6>
                    <h4 class="text-secondary">${resources.cpu.infrastructure.toFixed(1)}</h4>
                </div>
            </div>
        </div>
        <hr>
        <div class="row">
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">DB 서버 CPU</h6>
                    <h4 class="text-info">${(resources.cpu.infrastructure * 0.3).toFixed(1)}</h4>
                    <small class="text-muted">인프라의 30%</small>
                </div>
            </div>
            <div class="col-6">
                <div class="text-center">
                    <h6 class="text-muted">총 CPU</h6>
                    <h4 class="text-primary">${resources.cpu.total.toFixed(1)}</h4>
                    <small class="text-muted">서비스 + 인프라</small>
                </div>
            </div>
        </div>
        <hr>
        <div class="row">
            <div class="col-12">
                <div class="text-center">
                    <h6 class="text-muted">메모리 요구사항</h6>
                    <h4 class="text-success">${resources.actual_memory_gb ? resources.actual_memory_gb.toFixed(0) : (resources.cpu.total * 2.8).toFixed(0)} GB</h4>
                    <small class="text-muted">서버별 차등 할당 (일반 2GB/코어, 데이터 4GB/코어)</small>
                </div>
            </div>
        </div>
    `;
}

// 하드웨어 사양 표시
function displayHardwareSpecification(hardwareSpec) {
    try {
        const specDiv = document.getElementById('hardwareSpecification');
        
        // DOM 요소 존재 확인
        if (!specDiv) {
            console.warn('하드웨어 사양 DOM 요소를 찾을 수 없습니다.');
            return;
        }
        
        let html = '<div class="row">';
    
    // AI 처리 서버 (GPU 기반)
    if (hardwareSpec.gpu_servers.length > 0) {
        html += `
            <div class="col-md-6 mb-3">
                <div class="card">
                    <div class="card-header bg-success text-white">
                        <h6 class="mb-0">AI 처리 서버</h6>
                    </div>
                    <div class="card-body">
        `;
        
        hardwareSpec.gpu_servers.forEach(server => {
            html += `
                <div class="mb-2">
                    <strong>${server.type}</strong> x ${server.count}대<br>
                    <small class="text-muted">
                        GPU: ${server.gpu_per_server}개, 
                        CPU: ${server.cpu_cores}코어, 
                        RAM: ${server.ram_gb}GB, 
                        스토리지: ${server.storage_nvme_tb}TB
                    </small>
                    <br><small class="text-info">
                        용도: ${server.purpose}
                    </small>
                </div>
            `;
        });
        
        html += '</div></div></div>';
    }
    
    // 음성/텍스트 처리 서버 (CPU 기반)
    if (hardwareSpec.cpu_servers.length > 0) {
        html += `
            <div class="col-md-6 mb-3">
                <div class="card">
                    <div class="card-header bg-warning text-dark">
                        <h6 class="mb-0">음성/텍스트 처리 서버</h6>
                    </div>
                    <div class="card-body">
        `;
        
        hardwareSpec.cpu_servers.forEach(server => {
            html += `
                <div class="mb-2">
                    <strong>${server.type}</strong> x ${server.count}대<br>
                    <small class="text-muted">
                        CPU: ${server.cpu_cores}코어, 
                        RAM: ${server.ram_gb}GB, 
                        스토리지: ${server.storage_ssd_tb || server.storage_nvme_tb || '정보 없음'}TB
                    </small>
                    <br><small class="text-info">
                        용도: ${server.purpose}
                    </small>
                </div>
            `;
        });
        
        html += '</div></div></div>';
    }
    
    // 데이터 저장 서버
    if (hardwareSpec.storage_servers.length > 0) {
        html += `
            <div class="col-md-6 mb-3">
                <div class="card">
                    <div class="card-header bg-info text-white">
                        <h6 class="mb-0">데이터 저장 서버</h6>
                    </div>
                    <div class="card-body">
        `;
        
        hardwareSpec.storage_servers.forEach(server => {
            html += `
                <div class="mb-2">
                    <strong>${server.type}</strong> x ${server.count}대<br>
                    <small class="text-muted">
                        CPU: ${server.cpu_cores}코어, 
                        RAM: ${server.ram_gb}GB, 
                        스토리지: ${server.storage_raid10_tb}TB (RAID 10)
                    </small>
                </div>
            `;
        });
        
        html += '</div></div></div>';
    }
    
    // 공통 서비스 서버
    if (hardwareSpec.infrastructure_servers && hardwareSpec.infrastructure_servers.length > 0) {
        html += `
            <div class="col-md-6 mb-3">
                <div class="card">
                    <div class="card-header bg-secondary text-white">
                        <h6 class="mb-0">공통 서비스 서버</h6>
                    </div>
                    <div class="card-body">
        `;
        
        hardwareSpec.infrastructure_servers.forEach(server => {
            html += `
                <div class="mb-2">
                    <strong>${server.type}</strong> x ${server.count}대<br>
                    <small class="text-muted">
                        CPU: ${server.cpu_cores}코어, 
                        RAM: ${server.ram_gb}GB, 
                        스토리지: ${server.storage_ssd_tb}TB (SSD)
                    </small>
                    <br><small class="text-info">
                        용도: ${server.purpose}
                    </small>
                </div>
            `;
        });
        
        html += '</div></div></div>';
    }
    
    html += '</div>';
    
    // 네트워크 요구사항
    html += `
        <div class="alert alert-info mt-3">
            <strong>네트워크 요구사항:</strong> ${hardwareSpec.network_requirements || 'N/A'}
        </div>
        <div class="alert alert-warning">
            <strong>인프라 참고사항:</strong> ${hardwareSpec.infrastructure_notes || 'N/A'}
        </div>
        <div class="alert alert-success">
            <strong>시스템 요약:</strong> 
            총 서버: ${hardwareSpec.gpu_servers.length + hardwareSpec.cpu_servers.length + hardwareSpec.storage_servers.length + hardwareSpec.infrastructure_servers.length}대 | 
            총 메모리: ${calculateTotalMemory(hardwareSpec)} GB | 
            총 스토리지: ${calculateTotalStorage(hardwareSpec)} TB
        </div>
    `;
    
    specDiv.innerHTML = html;
    } catch (error) {
        console.error('하드웨어 사양 표시 중 오류:', error);
        // 에러가 발생해도 다른 기능은 계속 작동하도록 함
    }
}

// 서버 구성 상세 테이블 표시
function displayServerConfigTable(serverConfigTable) {
    try {
        console.log('=== displayServerConfigTable 함수 시작 ===');
        console.log('DEBUG: serverConfigTable 데이터:', serverConfigTable);
        console.log('DEBUG: serverConfigTable 타입:', typeof serverConfigTable);
        console.log('DEBUG: serverConfigTable 길이:', serverConfigTable ? serverConfigTable.length : 'undefined');
        
        const tableBody = document.getElementById('serverConfigTable');
        const tableContainer = document.getElementById('server-config-table');
        
        console.log('DEBUG: tableBody 요소:', tableBody);
        console.log('DEBUG: tableContainer 요소:', tableContainer);
        
        // DOM 요소 존재 확인
        if (!tableBody || !tableContainer) {
            console.error('❌ 서버 구성 테이블 DOM 요소를 찾을 수 없습니다.');
            console.error('tableBody:', tableBody);
            console.error('tableContainer:', tableContainer);
            
            // DOM 요소들을 다시 찾아보기
            console.log('DEBUG: 전체 DOM에서 serverConfigTable 검색:', document.getElementById('serverConfigTable'));
            console.log('DEBUG: 전체 DOM에서 server-config-table 검색:', document.getElementById('server-config-table'));
            return;
        }
        
        console.log('✅ DOM 요소 찾기 성공');
        
        if (serverConfigTable && serverConfigTable.length > 0) {
            console.log('✅ 서버 구성 데이터 처리 시작, 행 수:', serverConfigTable.length);
            
            let tableHtml = '';
            serverConfigTable.forEach((server, index) => {
                console.log(`DEBUG: 서버 ${index} 처리:`, server);
                tableHtml += `
                    <tr>
                        <td>${server.role || '-'}</td>
                        <td>${server.cpu_cores || '-'}</td>
                        <td>${server.ram_gb || '-'}</td>
                        <td>${server.quantity || '-'}</td>
                        <td>${server.ebs_gb || '-'}</td>
                        <td>${server.instance_storage_gb || '-'}</td>
                        <td>${server.nas || '-'}</td>
                        <td>${server.gpu_type || '-'}</td>
                        <td>${server.gpu_ram_gb || '-'}</td>
                        <td>${server.gpu_quantity || '-'}</td>
                    </tr>
                `;
            });
            

            
            console.log('✅ 테이블 HTML 생성 완료, 길이:', tableHtml.length);
            console.log('DEBUG: 생성된 HTML 미리보기:', tableHtml.substring(0, 200) + '...');
            
            tableBody.innerHTML = tableHtml;
            tableContainer.style.display = 'block';
            
            console.log('✅ 테이블 표시 완료');
            console.log('DEBUG: tableBody.innerHTML 길이:', tableBody.innerHTML.length);
            console.log('DEBUG: tableContainer.style.display:', tableContainer.style.display);
        } else {
            console.warn('⚠️ 서버 구성 데이터가 없습니다.');
            console.log('DEBUG: serverConfigTable 값:', serverConfigTable);
            tableContainer.style.display = 'none';
        }
    } catch (error) {
        console.error('❌ 서버 구성 테이블 표시 중 오류:', error);
        console.error('에러 상세:', error.stack);
        // 에러가 발생해도 다른 기능은 계속 작동하도록 함
    }
    
    console.log('=== displayServerConfigTable 함수 종료 ===');
}

// 테이블 표시 테스트 함수
function testTableDisplay() {
    console.log('🧪 테이블 표시 테스트 시작');
    
    // 테스트 데이터 생성
    const testData = [
        {
            'role': '테스트 GPU 서버',
            'cpu_cores': 32,
            'ram_gb': 256,
            'quantity': 1,
            'ebs_gb': 2000,
            'instance_storage_gb': 2000,
            'nas': '-',
            'gpu_type': 'T4',
            'gpu_ram_gb': 16,
            'gpu_quantity': 3
        },
        {
            'role': '테스트 CPU 서버',
            'cpu_cores': 48,
            'ram_gb': 128,
            'quantity': 1,
            'ebs_gb': 1000,
            'instance_storage_gb': 1000,
            'nas': '-',
            'gpu_type': '-',
            'gpu_ram_gb': '-',
            'gpu_quantity': '-'
        }
    ];
    
    console.log('테스트 데이터:', testData);
    
    // 테이블 표시 함수 호출
    displayServerConfigTable(testData);
    
    console.log('🧪 테이블 표시 테스트 완료');
}

// 디버그 정보 표시 함수
function showDebugInfo() {
    console.log('🔍 디버그 정보 표시 시작');
    
    const debugInfo = document.getElementById('debugInfo');
    const debugContent = document.getElementById('debugContent');
    
    if (debugInfo && debugContent) {
        const tableBody = document.getElementById('serverConfigTable');
        const tableContainer = document.getElementById('server-config-table');
        
        let debugHtml = `
            <p><strong>DOM 요소 상태:</strong></p>
            <ul>
                <li>tableBody 존재: ${tableBody ? '✅' : '❌'}</li>
                <li>tableContainer 존재: ${tableContainer ? '✅' : '❌'}</li>
            </ul>
        `;
        
        if (tableBody) {
            debugHtml += `
                <p><strong>tableBody 내용:</strong></p>
                <pre>${tableBody.innerHTML}</pre>
            `;
        }
        
        if (tableContainer) {
            debugHtml += `
                <p><strong>tableContainer 스타일:</strong></p>
                <pre>display: ${tableContainer.style.display}</pre>
            `;
        }
        
        debugContent.innerHTML = debugHtml;
        debugInfo.style.display = 'block';
        
        console.log('🔍 디버그 정보 표시 완료');
    } else {
        console.error('디버그 정보 DOM 요소를 찾을 수 없습니다');
    }
}



// 에러 표시
function showError(message) {
    const results = document.getElementById('results');
    results.innerHTML = `
        <div class="alert alert-danger">
            <i class="fas fa-exclamation-triangle me-2"></i>
            ${message}
        </div>
    `;
}

// 메모리 총량 계산
function calculateTotalMemory(hardwareSpec) {
    let totalMemory = 0;
    
    // GPU 서버 메모리
    hardwareSpec.gpu_servers.forEach(server => {
        totalMemory += server.ram_gb * server.count;
    });
    
    // CPU 서버 메모리
    hardwareSpec.cpu_servers.forEach(server => {
        totalMemory += server.ram_gb * server.count;
    });
    
    // 스토리지 서버 메모리
    hardwareSpec.storage_servers.forEach(server => {
        totalMemory += server.ram_gb * server.count;
    });
    
    // 인프라 서버 메모리
    hardwareSpec.infrastructure_servers.forEach(server => {
        totalMemory += server.ram_gb * server.count;
    });
    
    return totalMemory;
}

// 스토리지 총량 계산
function calculateTotalStorage(hardwareSpec) {
    let totalStorage = 0;
    
    // GPU 서버 스토리지
    hardwareSpec.gpu_servers.forEach(server => {
        if (server.storage_nvme_tb) {
            totalStorage += server.storage_nvme_tb * server.count;
        }
    });
    
    // CPU 서버 스토리지
    hardwareSpec.cpu_servers.forEach(server => {
        if (server.storage_nvme_tb) {
            totalStorage += server.storage_nvme_tb * server.count;
        }
    });
    
    // 스토리지 서버 스토리지
    hardwareSpec.storage_servers.forEach(server => {
        if (server.storage_raid10_tb) {
            totalStorage += server.storage_raid10_tb * server.count;
        }
    });
    
    // 인프라 서버 스토리지
    hardwareSpec.infrastructure_servers.forEach(server => {
        if (server.storage_ssd_tb) {
            totalStorage += server.storage_ssd_tb * server.count;
        }
    });
    
    return totalStorage.toFixed(1);
}

// 테이블에서 총 CPU 계산
function calculateTotalCpuFromTable(serverData) {
    if (!serverData || !Array.isArray(serverData)) return 0;
    
    let total = 0;
    serverData.forEach(server => {
        if (server.cpu_cores && server.quantity) {
            total += server.cpu_cores * server.quantity;
        }
    });
    return total;
}

// 테이블에서 총 메모리 계산
function calculateTotalMemoryFromTable(serverData) {
    if (!serverData || !Array.isArray(serverData)) return 0;
    
    let total = 0;
    serverData.forEach(server => {
        if (server.ram_gb && server.quantity) {
            total += server.ram_gb * server.quantity;
        }
    });
    return total;
}

// 테이블에서 총 서버 수량 계산
function calculateTotalQuantityFromTable(serverData) {
    if (!serverData || !Array.isArray(serverData)) return 0;
    
    let total = 0;
    serverData.forEach(server => {
        if (server.quantity) {
            total += server.quantity;
        }
    });
    return total;
}

// 테이블에서 총 EBS 스토리지 계산
function calculateTotalEbsFromTable(serverData) {
    if (!serverData || !Array.isArray(serverData)) return 0;
    
    let total = 0;
    serverData.forEach(server => {
        if (server.ebs_gb && server.quantity && server.ebs_gb !== '-') {
            total += server.ebs_gb * server.quantity;
        }
    });
    return total;
}

// 테이블에서 총 인스턴스 스토리지 계산
function calculateTotalInstanceStorageFromTable(serverData) {
    if (!serverData || !Array.isArray(serverData)) return 0;
    
    let total = 0;
    serverData.forEach(server => {
        if (server.instance_storage_gb && server.quantity && server.instance_storage_gb !== '-') {
            // TB 단위로 변환
            let storageValue = server.instance_storage_gb;
            if (typeof storageValue === 'string' && storageValue.includes('TB')) {
                storageValue = parseFloat(storageValue.replace(' TB', ''));
            } else if (typeof storageValue === 'number') {
                storageValue = storageValue / 1000; // GB를 TB로 변환
            }
            total += storageValue * server.quantity;
        }
    });
    return total.toFixed(1);
}

// 디바운스 함수
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// PDF 보고서 다운로드 함수 (Playwright 기반)
async function downloadPDF() {
    try {
        // PDF 상태 표시
        const pdfStatus = document.getElementById('pdfStatus');
        const pdfBtn = document.getElementById('pdfDownloadBtn');
        
        if (pdfStatus && pdfBtn) {
            pdfStatus.style.display = 'block';
            pdfBtn.disabled = true;
            pdfBtn.innerHTML = '<i class="fas fa-spinner fa-spin me-2"></i>PDF 생성 중...';
        }
        
        // 계산 결과 확인
        const resultsSection = document.getElementById('results');
        if (!resultsSection || resultsSection.style.display === 'none') {
            throw new Error('계산 결과가 없습니다. 먼저 하드웨어 계산을 실행해주세요.');
        }
        
        // 프로젝트 제목 가져오기
        const projectTitle = document.getElementById('projectTitle')?.value || 'ECP-AI 하드웨어 사양서';
        
        // 상태 업데이트
        if (pdfStatus) {
            pdfStatus.innerHTML = '<small class="text-info">📄 서버에서 PDF 생성 중...</small>';
        }
        
        // Playwright PDF 생성 API 호출
        const response = await fetch('/api/generate-pdf-playwright', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                projectTitle: projectTitle
            })
        });
        
        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'PDF 생성 실패');
        }
        
        // PDF 파일 다운로드
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${projectTitle.replace(/[^a-zA-Z0-9가-힣]/g, '_')}.pdf`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        
        // 성공 상태 표시
        if (pdfStatus && pdfBtn) {
            pdfStatus.innerHTML = '<small class="text-success">✅ PDF 다운로드 완료!</small>';
            pdfBtn.disabled = false;
            pdfBtn.innerHTML = '<i class="fas fa-download me-2"></i>PDF 다운로드';
            
            // 3초 후 상태 메시지 숨김
            setTimeout(() => {
                pdfStatus.style.display = 'none';
            }, 3000);
        }
        
        console.log('PDF 다운로드 완료');
        
    } catch (error) {
        console.error('PDF 생성 오류:', error);
        alert(`PDF 다운로드 중 오류가 발생했습니다: ${error.message}`);
        
        // 오류 상태 복구
        const pdfStatus = document.getElementById('pdfStatus');
        const pdfBtn = document.getElementById('pdfDownloadBtn');
        if (pdfStatus && pdfBtn) {
            pdfStatus.innerHTML = '<small class="text-danger">❌ PDF 생성 실패</small>';
            pdfBtn.disabled = false;
            pdfBtn.innerHTML = '<i class="fas fa-download me-2"></i>PDF 다운로드';
            
            setTimeout(() => {
                pdfStatus.style.display = 'none';
            }, 3000);
        }
    }
}

// 입력값 요약 표시 함수
function displayInputSummary() {
    const inputSummary = document.getElementById('inputSummary');
    if (inputSummary) {
        inputSummary.style.display = 'block';
    }
}

// PDF용 입력값 요약 업데이트
function updateInputSummaryForPDF() {
    const inputSummary = document.getElementById('inputSummary');
    console.log('📋 입력값 요약 요소:', inputSummary);
    
    if (!inputSummary) {
        console.error('❌ inputSummary 요소를 찾을 수 없습니다!');
        return;
    }
    
    // 현재 입력값들 수집
    const inputs = {
        callbot: parseInt(document.getElementById('callbot')?.value || '0'),
        chatbot: parseInt(document.getElementById('chatbot')?.value || '0'),
        advisor: parseInt(document.getElementById('advisor')?.value || '0'),
        stt: parseInt(document.getElementById('stt')?.value || '0'),
        tts: parseInt(document.getElementById('tts')?.value || '0'),
        ta: parseInt(document.getElementById('ta')?.value || '0'),
        qa: parseInt(document.getElementById('qa')?.value || '0'),
        gpu_type: 'auto'
    };
    
    console.log('📊 수집된 입력값:', inputs);
    
    // 입력값 요약 요소들 업데이트 및 확인
    const elements = {
        inputCallbot: document.getElementById('inputCallbot'),
        inputChatbot: document.getElementById('inputChatbot'),
        inputAdvisor: document.getElementById('inputAdvisor'),
        inputSTT: document.getElementById('inputSTT'),
        inputTTS: document.getElementById('inputTTS'),
        inputTA: document.getElementById('inputTA'),
        inputQA: document.getElementById('inputQA'),
        inputGPUType: document.getElementById('inputGPUType')
    };
    
    // 각 요소 확인 및 업데이트
    Object.keys(elements).forEach(key => {
        const element = elements[key];
        if (element) {
            const value = key === 'inputGPUType' ? inputs.gpu_type.toUpperCase() : inputs[key.replace('input', '').toLowerCase()];
            element.textContent = value;
            console.log(`✅ ${key} 업데이트: ${value}`);
        } else {
            console.error(`❌ ${key} 요소를 찾을 수 없습니다!`);
        }
    });
    
    // 입력값 요약 섹션 강제 표시
    inputSummary.style.display = 'block';
    inputSummary.style.visibility = 'visible';
    inputSummary.style.opacity = '1';
    
    console.log('✅ PDF용 입력값 요약 업데이트 완료');
}

// 현재 화면의 결과 데이터 수집 (강화된 디버깅)
function collectCurrentResults() {
    console.log('=== PDF 데이터 수집 시작 ===');
    
    // 입력 데이터 수집
    const inputs = {
        projectTitle: document.getElementById('projectTitle')?.value || '',
        callbot: parseInt(document.getElementById('callbot')?.value || '0'),
        chatbot: parseInt(document.getElementById('chatbot')?.value || '0'),
        advisor: parseInt(document.getElementById('advisor')?.value || '0'),
        stt: parseInt(document.getElementById('stt')?.value || '0'),
        tts: parseInt(document.getElementById('tts')?.value || '0'),
        ta: parseInt(document.getElementById('ta')?.value || '0'),
        qa: parseInt(document.getElementById('qa')?.value || '0'),
        gpu_type: 'auto'
    };
    console.log('입력 데이터:', inputs);
    
    // 서버 테이블 존재 확인
    const serverTable = document.getElementById('serverConfigTable');
    console.log('서버 테이블 존재:', !!serverTable);
    
    if (!serverTable) {
        console.error('서버 테이블을 찾을 수 없습니다.');
        return null;
    }
    
    const serverRows = serverTable.querySelectorAll('tbody tr');
    console.log('서버 테이블 행 수:', serverRows.length);
    
    if (serverRows.length === 0) {
        console.error('서버 테이블에 데이터가 없습니다.');
        return null;
    }
    
    // 서버 테이블 데이터 수집
    const servers = [];
    let summary = {
        total_servers: 0,
        total_cpu: 0,
        total_gpu: 0,
        total_memory: 0,
        total_storage: 0
    };
    
    serverRows.forEach((row, index) => {
        const cells = row.querySelectorAll('td');
        console.log(`행 ${index}: 셀 수 ${cells.length}`);
        
        if (cells.length >= 5) {
            // 각 셀의 내용 디버깅
            for (let i = 0; i < Math.min(cells.length, 10); i++) {
                console.log(`  셀 ${i}: "${cells[i]?.textContent?.trim()}"`);
            }
            
            const server = {
                role: cells[0]?.textContent?.trim() || '',
                cpu_cores: parseInt(cells[1]?.textContent?.trim() || '0'),
                ram_gb: parseInt(cells[2]?.textContent?.trim() || '0'),
                quantity: parseInt(cells[3]?.textContent?.trim() || '0'),
                instance_storage_gb: parseInt(cells[5]?.textContent?.replace(/[,\s]/g, '') || '0'),
                gpu_type: cells.length > 7 ? (cells[7]?.textContent?.trim() || '-') : '-',
                gpu_ram_gb: cells.length > 8 ? (cells[8]?.textContent?.trim() || '-') : '-',
                gpu_quantity: cells.length > 9 ? (cells[9]?.textContent?.trim() || '-') : '-'
            };
            
            console.log(`서버 ${index}:`, server);
            servers.push(server);
            
            // 요약 데이터 계산
            summary.total_servers += server.quantity;
            summary.total_cpu += server.cpu_cores * server.quantity;
            summary.total_memory += server.ram_gb * server.quantity;
            summary.total_storage += (server.instance_storage_gb / 1000) * server.quantity; // GB to TB
            
            if (server.gpu_quantity !== '-' && !isNaN(parseInt(server.gpu_quantity))) {
                summary.total_gpu += parseInt(server.gpu_quantity) * server.quantity;
            }
        }
    });
    
    console.log('최종 요약:', summary);
    console.log('총 서버 수:', servers.length);
    
    // 데이터 유효성 검사
    if (servers.length === 0) {
        console.error('유효한 서버 데이터가 없습니다.');
        return null;
    }
    
    const result = {
        inputs: inputs,
        summary: summary,
        servers: servers,
        timestamp: new Date().toLocaleString('ko-KR')
    };
    
    console.log('=== PDF 데이터 수집 완료 ===');
    console.log('최종 결과:', result);
    
    return result;
}

// AWS 비용 분석 표시 함수
function displayAWSCostAnalysis(costData) {
    console.log('=== AWS 비용 분석 표시 시작 ===');
    console.log('비용 데이터:', costData);
    
    const container = document.getElementById('awsCostAnalysis');
    if (!container) {
        console.error('AWS 비용 분석 컨테이너를 찾을 수 없습니다.');
        return;
    }
    
    container.innerHTML = `
        <div class="card">
            <div class="card-header">
                <h5><i class="fas fa-cloud"></i> AWS 비용 분석</h5>
            </div>
            <div class="card-body">
                <div class="row mb-4">
                    <div class="col-md-6">
                        <div class="cost-summary">
                            <h6>총 예상 비용</h6>
                            <div class="cost-item">
                                <span class="cost-label">월간 비용:</span>
                                <span class="cost-value">$${costData.total_monthly_cost_usd.toLocaleString()}</span>
                            </div>
                            <div class="cost-item">
                                <span class="cost-label">연간 비용:</span>
                                <span class="cost-value">$${costData.total_annual_cost_usd.toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="chart-container">
                            <canvas id="awsCostBreakdownChart" width="400" height="200"></canvas>
                        </div>
                    </div>
                </div>
                
                <div class="aws-detail-table-container">
                    <h6>상세 인스턴스 매핑</h6>
                    <div id="awsDetailTable"></div>
                </div>
            </div>
        </div>
    `;
    
    // 비용 분석 차트 생성
    createCostBreakdownChart(costData.cost_by_category);
    
    // 상세 테이블 생성
    createAWSDetailTable(costData.instance_breakdown);
    
    console.log('=== AWS 비용 분석 표시 완료 ===');
}

// AWS 비용 분석 차트 생성
function createCostBreakdownChart(costByCategory) {
    const ctx = document.getElementById('awsCostBreakdownChart');
    if (!ctx) {
        console.error('AWS 비용 차트 캔버스를 찾을 수 없습니다.');
        return;
    }
    
    const labels = Object.keys(costByCategory);
    const data = Object.values(costByCategory);
    const colors = [
        '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
        '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
    ];
    
    new Chart(ctx.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((value / total) * 100).toFixed(1);
                            return `${label}: $${value.toLocaleString()} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// AWS 상세 테이블 생성
function createAWSDetailTable(instanceBreakdown) {
    const container = document.getElementById('awsDetailTable');
    if (!container) {
        console.error('AWS 상세 테이블 컨테이너를 찾을 수 없습니다.');
        return;
    }
    
    let tableHTML = `
        <div class="table-responsive">
            <table class="table table-striped table-hover">
                <thead class="table-dark">
                    <tr>
                        <th>서버 역할</th>
                        <th>원본 사양</th>
                        <th>AWS 인스턴스</th>
                        <th>수량</th>
                        <th>월간 비용</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    instanceBreakdown.forEach(instance => {
        const originalSpecs = instance.original_specs;
        const awsInstance = instance.aws_instance;
        
        let originalSpecsText = `CPU: ${originalSpecs.cpu_cores}코어, RAM: ${originalSpecs.ram_gb}GB`;
        if (originalSpecs.gpu_count > 0) {
            originalSpecsText += `, GPU: ${originalSpecs.gpu_count}개`;
        }
        
        let awsInstanceText = '매핑 실패';
        if (awsInstance) {
            awsInstanceText = `${awsInstance.instance_type}<br>`;
            awsInstanceText += `CPU: ${awsInstance.vcpu}코어, RAM: ${awsInstance.memory_gb}GB`;
            if (awsInstance.gpu_count > 0) {
                awsInstanceText += `<br>GPU: ${awsInstance.gpu_count}개 (${awsInstance.gpu_type})`;
            }
        }
        
        const monthlyCost = instance.total_monthly_cost > 0 ? 
            `$${instance.total_monthly_cost.toLocaleString()}` : 
            '매핑 실패';
        
        tableHTML += `
            <tr>
                <td><strong>${instance.server_role}</strong></td>
                <td>${originalSpecsText}</td>
                <td>${awsInstanceText}</td>
                <td>${instance.quantity}대</td>
                <td class="text-end">${monthlyCost}</td>
            </tr>
        `;
    });
    
    tableHTML += `
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = tableHTML;
}

// NCP 비용 분석 표시 함수
function displayNCPCostAnalysis(costData) {
    console.log('=== NCP 비용 분석 표시 시작 ===');
    console.log('비용 데이터:', costData);
    
    const container = document.getElementById('ncpCostAnalysis');
    if (!container) {
        console.error('NCP 비용 분석 컨테이너를 찾을 수 없습니다.');
        return;
    }
    
    container.innerHTML = `
        <div class="card">
            <div class="card-header">
                <h5><i class="fas fa-cloud"></i> 네이버 클라우드 플랫폼 비용 분석</h5>
            </div>
            <div class="card-body">
                <div class="row mb-4">
                    <div class="col-md-6">
                        <div class="cost-summary-ncp">
                            <h6>총 예상 비용</h6>
                            <div class="cost-item">
                                <span class="cost-label">월간 비용:</span>
                                <span class="cost-value">₩${costData.total_monthly_cost_krw.toLocaleString()}</span>
                            </div>
                            <div class="cost-item">
                                <span class="cost-label">연간 비용:</span>
                                <span class="cost-value">₩${costData.total_annual_cost_krw.toLocaleString()}</span>
                            </div>
                        </div>
                    </div>
                    <div class="col-md-6">
                        <div class="chart-container">
                            <canvas id="ncpCostBreakdownChart" width="400" height="200"></canvas>
                        </div>
                    </div>
                </div>
                
                <div class="ncp-detail-table-container">
                    <h6>상세 인스턴스 매핑</h6>
                    <div id="ncpDetailTable"></div>
                </div>
            </div>
        </div>
    `;
    
    // 비용 분석 차트 생성
    createNCPCostBreakdownChart(costData.cost_by_category);
    
    // 상세 테이블 생성
    createNCPDetailTable(costData.instance_breakdown);
    
    console.log('=== NCP 비용 분석 표시 완료 ===');
}

// NCP 비용 분석 차트 생성
function createNCPCostBreakdownChart(costByCategory) {
    const ctx = document.getElementById('ncpCostBreakdownChart');
    if (!ctx) {
        console.error('NCP 비용 차트 캔버스를 찾을 수 없습니다.');
        return;
    }
    
    const labels = Object.keys(costByCategory);
    const data = Object.values(costByCategory);
    const colors = [
        '#00C73C', '#00A32A', '#00D646', '#32E15C', 
        '#5CE872', '#86EF88', '#B0F69E', '#DAFDB4'
    ];
    
    new Chart(ctx.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = context.parsed;
                            const total = context.dataset.data.reduce((a, b) => a + b, 0);
                            const percentage = ((value / total) * 100).toFixed(1);
                            return `${label}: ₩${value.toLocaleString()} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

// NCP 상세 테이블 생성
function createNCPDetailTable(instanceBreakdown) {
    const container = document.getElementById('ncpDetailTable');
    if (!container) {
        console.error('NCP 상세 테이블 컨테이너를 찾을 수 없습니다.');
        return;
    }
    
    let tableHTML = `
        <div class="table-responsive">
            <table class="table table-striped table-hover">
                <thead class="table-success">
                    <tr>
                        <th>서버 역할</th>
                        <th>원본 사양</th>
                        <th>NCP 인스턴스</th>
                        <th>수량</th>
                        <th>월간 비용</th>
                    </tr>
                </thead>
                <tbody>
    `;
    
    instanceBreakdown.forEach(instance => {
        const originalSpecs = instance.original_specs;
        const ncpInstance = instance.ncp_instance;
        
        let originalSpecsText = `CPU: ${originalSpecs.cpu_cores}코어, RAM: ${originalSpecs.ram_gb}GB`;
        if (originalSpecs.gpu_count > 0) {
            originalSpecsText += `, GPU: ${originalSpecs.gpu_count}개`;
        }
        
        let ncpInstanceText = '매핑 실패';
        if (ncpInstance) {
            ncpInstanceText = `${ncpInstance.instance_type}<br>`;
            ncpInstanceText += `CPU: ${ncpInstance.vcpu}코어, RAM: ${ncpInstance.memory_gb}GB`;
            if (ncpInstance.gpu_count > 0) {
                ncpInstanceText += `<br>GPU: ${ncpInstance.gpu_count}개 (${ncpInstance.gpu_type})`;
            }
        }
        
        const monthlyCost = instance.total_monthly_cost > 0 ? 
            `₩${instance.total_monthly_cost.toLocaleString()}` : 
            '매핑 실패';
        
        tableHTML += `
            <tr>
                <td><strong>${instance.server_role}</strong></td>
                <td>${originalSpecsText}</td>
                <td>${ncpInstanceText}</td>
                <td>${instance.quantity}대</td>
                <td class="text-end">${monthlyCost}</td>
            </tr>
        `;
    });
    
    tableHTML += `
                </tbody>
            </table>
        </div>
    `;
    
    container.innerHTML = tableHTML;
}



// 통합 클라우드 비용 비교 표시
function displayCloudCostComparison(awsData, ncpData, mspData) {
    console.log("=== 통합 클라우드 비용 비교 표시 시작 ===");
    
    const container = document.getElementById("awsCostAnalysis");
    if (!container) {
        console.error("클라우드 비용 분석 컨테이너를 찾을 수 없습니다.");
        return;
    }
    
    // 환율 적용 (은행 기준 환율)
    const exchangeRate = 1350; // USD to KRW
    
    let awsCostKRW = 0;
    let awsAnnualKRW = 0;
    if (awsData) {
        awsCostKRW = awsData.total_monthly_cost_usd * exchangeRate;
        awsAnnualKRW = awsData.total_annual_cost_usd * exchangeRate;
    }
    
    let ncpCostKRW = 0;
    let ncpAnnualKRW = 0;
    if (ncpData) {
        ncpCostKRW = ncpData.total_monthly_cost_krw;
        ncpAnnualKRW = ncpData.total_annual_cost_krw;
    }
    
    // [advice from AI] 트래픽 비용 정보 준비
    let trafficCostHTML = '';
    const hasTrafficData = (awsData && awsData.traffic_cost) || (ncpData && ncpData.traffic_cost);
    
    if (hasTrafficData) {
        const trafficDetail = ncpData?.traffic_detail || awsData?.traffic_detail || {};
        const trafficComparison = ncpData?.traffic_comparison || {};
        
        const awsTrafficCost = awsData?.traffic_cost || {};
        const ncpTrafficCost = ncpData?.traffic_cost || {};
        
        trafficCostHTML = `
            <div class="row mb-4">
                <div class="col-12">
                    <div class="traffic-cost-analysis">
                        <h6>📊 월간 트래픽 비용 분석 (G.711 코덱, 100% 녹취)</h6>
                        <div class="alert alert-info mb-3">
                            <small>
                                <i class="fas fa-info-circle me-1"></i>
                                <strong>트래픽 산정 기준:</strong> 
                                코덱 G.711 (양방향 1.30 MB/분) | 
                                STT 스트리밍 1.5배 | 
                                녹취 다운로드 100% | 
                                상담원당 일 150콜 × 4분 × 22일
                            </small>
                        </div>
                        
                        <div class="row mb-3">
                            <div class="col-md-4">
                                <div class="traffic-summary-card">
                                    <h6>🔢 월간 트래픽량</h6>
                                    <div class="traffic-item">
                                        <span>음성 트래픽:</span>
                                        <strong>${(trafficDetail.voice_traffic_gb || 0).toLocaleString()} GB</strong>
                                    </div>
                                    <div class="traffic-item">
                                        <span>STT 추가:</span>
                                        <strong>${(trafficDetail.stt_additional_gb || 0).toLocaleString()} GB</strong>
                                    </div>
                                    <div class="traffic-item">
                                        <span>녹취 다운로드:</span>
                                        <strong>${(trafficDetail.recording_download_gb || 0).toLocaleString()} GB</strong>
                                    </div>
                                    <div class="traffic-item total">
                                        <span>총 아웃바운드:</span>
                                        <strong>${(trafficDetail.total_outbound_gb || 0).toLocaleString()} GB</strong>
                                    </div>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="traffic-cost-card aws">
                                    <h6><i class="fab fa-aws"></i> AWS 트래픽 비용</h6>
                                    <div class="traffic-item">
                                        <span>데이터 전송:</span>
                                        <strong>$${(awsTrafficCost.data_transfer_usd || 0).toLocaleString()}</strong>
                                    </div>
                                    <div class="traffic-item">
                                        <span>NAT Gateway:</span>
                                        <strong>$${(awsTrafficCost.nat_gateway_usd || 0).toLocaleString()}</strong>
                                    </div>
                                    <div class="traffic-item">
                                        <span>ALB:</span>
                                        <strong>$${(awsTrafficCost.alb_usd || 0).toLocaleString()}</strong>
                                    </div>
                                    <div class="traffic-item total">
                                        <span>월간 합계:</span>
                                        <strong>₩${(awsTrafficCost.total_monthly_krw || 0).toLocaleString()}</strong>
                                    </div>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="traffic-cost-card ncp">
                                    <h6><i class="fas fa-server"></i> NCP 트래픽 비용</h6>
                                    <div class="traffic-item">
                                        <span>데이터 전송:</span>
                                        <strong>₩${(ncpTrafficCost.data_transfer_krw || 0).toLocaleString()}</strong>
                                    </div>
                                    <div class="traffic-item">
                                        <span>NAT Gateway:</span>
                                        <strong>₩${(ncpTrafficCost.nat_gateway_krw || 0).toLocaleString()}</strong>
                                    </div>
                                    <div class="traffic-item">
                                        <span>Load Balancer:</span>
                                        <strong>₩${(ncpTrafficCost.lb_krw || 0).toLocaleString()}</strong>
                                    </div>
                                    <div class="traffic-item total">
                                        <span>월간 합계:</span>
                                        <strong>₩${(ncpTrafficCost.total_monthly_krw || 0).toLocaleString()}</strong>
                                    </div>
                                </div>
                            </div>
                        </div>
                        
                        ${trafficComparison.recommended_csp ? `
                        <div class="traffic-recommendation">
                            <div class="recommendation-badge ${trafficComparison.recommended_csp === 'NCP' ? 'ncp' : 'aws'}">
                                💡 <strong>트래픽 비용 권장:</strong> ${trafficComparison.recommended_csp}
                                (${Math.abs(trafficComparison.cost_difference_krw || 0).toLocaleString()}원 ${trafficComparison.recommended_csp === 'NCP' ? '절감' : '추가'}, 
                                ${trafficComparison.savings_percentage || 0}% ${trafficComparison.recommended_csp === 'NCP' ? '저렴' : '비쌈'})
                            </div>
                        </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `;
    }
    
    // MSP 등급별 비용 정보 준비
    let mspLevelsHTML = '';
    if (mspData) {
        mspLevelsHTML = `
            <div class="row mb-4">
                <div class="col-12">
                    <div class="msp-levels-comparison">
                        <h6>🛠️ MSP 서비스 등급별 비용 비교</h6>
                        <div class="row">
                            <div class="col-md-6">
                                <h6><i class="fab fa-aws"></i> AWS Managed Services</h6>
                                <div class="msp-level-cards">
                                    ${Object.entries(mspData.aws_levels).map(([level, data]) => `
                                        <div class="msp-level-card">
                                            <div class="msp-level-header">
                                                <strong>${data.name}</strong> (${data.percentage}%)
                                            </div>
                                            <div class="msp-level-cost">
                                                <div class="cost-breakdown">
                                                    <span>인프라: ₩${mspData.aws_infrastructure_cost.toLocaleString()}</span>
                                                    <span>MSP: ₩${data.msp_cost.toLocaleString()}</span>
                                                </div>
                                                <div class="total-cost-display">
                                                    총계: ₩${data.total_cost.toLocaleString()}/월
                                                </div>
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                            <div class="col-md-6">
                                <h6><i class="fas fa-server"></i> NCP 관리형 서비스</h6>
                                <div class="msp-level-cards">
                                    ${Object.entries(mspData.ncp_levels).map(([level, data]) => `
                                        <div class="msp-level-card">
                                            <div class="msp-level-header">
                                                <strong>${data.name}</strong> (${data.percentage}%)
                                            </div>
                                            <div class="msp-level-cost">
                                                <div class="cost-breakdown">
                                                    <span>인프라: ₩${mspData.ncp_infrastructure_cost.toLocaleString()}</span>
                                                    <span>MSP: ₩${data.msp_cost.toLocaleString()}</span>
                                                </div>
                                                <div class="total-cost-display">
                                                    총계: ₩${data.total_cost.toLocaleString()}/월
                                                </div>
                                            </div>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    container.innerHTML = `
        <div class="card">
            <div class="card-header">
                <h5><i class="fas fa-cloud"></i> 클라우드 비용 분석</h5>
            </div>
            <div class="card-body">
                <div class="row mb-4">
                    ${awsData ? `
                    <div class="col-md-6">
                        <div class="cost-summary-aws">
                            <h6><i class="fab fa-aws"></i> AWS 인프라 비용</h6>
                            <div class="cost-item">
                                <span class="cost-label">월간 비용:</span>
                                <span class="cost-value">₩${awsCostKRW.toLocaleString()}</span>
                            </div>
                            <div class="exchange-rate">
                                <small>환율: $1 = ₩${exchangeRate.toLocaleString()}</small>
                            </div>
                        </div>
                    </div>
                    ` : ""}
                    
                    ${ncpData ? `
                    <div class="col-md-6">
                        <div class="cost-summary-ncp">
                            <h6><i class="fas fa-server"></i> NCP 인프라 비용</h6>
                            <div class="cost-item">
                                <span class="cost-label">월간 비용:</span>
                                <span class="cost-value">₩${ncpCostKRW.toLocaleString()}</span>
                            </div>
                            <div class="exchange-rate">
                                <small>원화 기준</small>
                            </div>
                        </div>
                    </div>
                    ` : ""}
                </div>
                
                ${trafficCostHTML}
                
                ${mspLevelsHTML}
                
                ${awsData && ncpData ? `
                <div class="row mb-4">
                    <div class="col-12">
                        <div class="cost-comparison">
                            <h6>💰 인프라 비용 비교 (MSP 제외)</h6>
                            <div class="comparison-item">
                                <span class="comparison-label">월간 비용 차이:</span>
                                <span class="comparison-value ${awsCostKRW < ncpCostKRW ? "aws-cheaper" : "ncp-cheaper"}">
                                    ${awsCostKRW < ncpCostKRW ? "AWS가 " : "NCP가 "}₩${Math.abs(awsCostKRW - ncpCostKRW).toLocaleString()} 저렴
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
                ` : ""}
                
                <div class="cloud-detail-tables">
                    ${awsData ? `
                    <div class="mb-4">
                        <h6><i class="fab fa-aws"></i> AWS 상세 인스턴스 매핑</h6>
                        <div id="awsDetailTable"></div>
                    </div>
                    ` : ""}
                    
                    ${ncpData ? `
                    <div class="mb-4">
                        <h6><i class="fas fa-server"></i> NCP 상세 인스턴스 매핑</h6>
                        <div id="ncpDetailTable"></div>
                    </div>
                    ` : ""}
                </div>
            </div>
        </div>
    `;
    
    // 상세 테이블 생성
    if (awsData) {
        createAWSDetailTable(awsData.instance_breakdown);
    }
    if (ncpData) {
        createNCPDetailTable(ncpData.instance_breakdown);
    }
    
    console.log("=== 통합 클라우드 비용 비교 표시 완료 ===");
}

// 가격 문자열을 숫자로 변환하는 함수
function parsePrice(priceString) {
    if (!priceString) return 0;
    return parseInt(priceString.toString().replace(/,/g, '')) || 0;
}

// 숫자를 쉼표 포함 가격 문자열로 변환하는 함수
function formatPrice(number) {
    return number.toLocaleString();
}

// 견적 조언 생성 함수
function generatePricingAdvice(totalRevenue, awsCostKRW, ncpCostKRW, awsMspCosts, ncpMspCosts, quantities, pricing, laborCost) {
    const advice = [];
    
    // 모든 옵션의 수익성 계산 (인건비 이미 포함됨)
    const options = [
        { name: 'AWS 인프라만', cost: awsCostKRW + laborCost, profit: totalRevenue - (awsCostKRW + laborCost) },
        { name: 'NCP 인프라만', cost: ncpCostKRW + laborCost, profit: totalRevenue - (ncpCostKRW + laborCost) },
        { name: 'AWS Economy', cost: awsMspCosts.economy, profit: totalRevenue - awsMspCosts.economy },
        { name: 'AWS Standard', cost: awsMspCosts.standard, profit: totalRevenue - awsMspCosts.standard },
        { name: 'AWS Premium', cost: awsMspCosts.premium, profit: totalRevenue - awsMspCosts.premium },
        { name: 'NCP 베이직', cost: ncpMspCosts.basic, profit: totalRevenue - ncpMspCosts.basic },
        { name: 'NCP 스탠다드', cost: ncpMspCosts.standard, profit: totalRevenue - ncpMspCosts.standard },
        { name: 'NCP 프리미엄', cost: ncpMspCosts.premium, profit: totalRevenue - ncpMspCosts.premium }
    ];
    
    // 가장 수익성 좋은 옵션 찾기
    const bestOption = options.reduce((best, current) => 
        current.profit > best.profit ? current : best
    );
    
    // 수익 발생 옵션들 찾기
    const profitableOptions = options.filter(option => option.profit > 0);
    
    // 1. 최적 옵션 추천
    if (bestOption.profit > 0) {
        const profitRate = ((bestOption.profit / bestOption.cost) * 100).toFixed(1);
        advice.push(`✅ <strong>${bestOption.name}</strong>이 가장 수익성이 좋습니다 (수익률: ${profitRate}%)`);
    } else {
        advice.push(`⚠️ 모든 옵션에서 손실 발생. 수주 단가 상향 조정이 필요합니다.`);
    }
    
    // 2. 수익 가능 옵션 수
    if (profitableOptions.length > 0) {
        advice.push(`💡 총 ${profitableOptions.length}개 옵션에서 수익 발생 가능합니다.`);
    }
    
    // 3. 서비스별 수익 기여도 분석
    const serviceRevenues = [
        { name: '콜봇', revenue: pricing.callbot * quantities.callbot },
        { name: '챗봇', revenue: pricing.chatbot * quantities.chatbot },
        { name: '어드바이저', revenue: pricing.advisor * quantities.advisor },
        { name: 'TA', revenue: pricing.ta * quantities.ta },
        { name: 'QA', revenue: pricing.qa * quantities.qa },
        { name: 'STT', revenue: pricing.stt * quantities.stt },
        { name: 'AICM', revenue: pricing.aicm * quantities.aicm }
    ].filter(service => service.revenue > 0);
    
    if (serviceRevenues.length > 0) {
        const topService = serviceRevenues.reduce((top, current) => 
            current.revenue > top.revenue ? current : top
        );
        const contribution = ((topService.revenue / totalRevenue) * 100).toFixed(1);
        advice.push(`📈 <strong>${topService.name}</strong>이 수익 기여도가 가장 높습니다 (${contribution}%)`);
    }
    
    // 4. 최소 수익 확보를 위한 권장 단가
    const minCost = Math.min(...options.map(opt => opt.cost).filter(cost => cost > 0));
    const recommendedRevenue = minCost * 1.2; // 20% 수익률 확보
    if (totalRevenue < recommendedRevenue) {
        advice.push(`📊 20% 수익률 확보를 위한 권장 총 수주 금액: <strong>₩${recommendedRevenue.toLocaleString()}</strong>`);
    }
    
    return advice;
}

// 수익성 분석 표시 함수
function displayProfitabilityAnalysis(data) {
    console.log("=== 수익성 분석 시작 ===");
    console.log("전달받은 데이터:", data);
    
    // 수주단가 데이터 가져오기 (쉼표 제거 후 파싱)
    const pricing = {
        callbot: parsePrice(document.getElementById('priceCallbot')?.value),
        chatbot: parsePrice(document.getElementById('priceChatbot')?.value),
        advisor: parsePrice(document.getElementById('priceAdvisor')?.value),
        ta: parsePrice(document.getElementById('priceTA')?.value),
        qa: parsePrice(document.getElementById('priceQA')?.value),
        stt: parsePrice(document.getElementById('priceSTT')?.value),
        aicm: parsePrice(document.getElementById('priceAICM')?.value)
    };
    
    // 수량 데이터 가져오기
    const quantities = {
        callbot: parseInt(document.getElementById('callbot')?.value) || 0,
        chatbot: parseInt(document.getElementById('chatbot')?.value) || 0,
        advisor: parseInt(document.getElementById('advisor')?.value) || 0,
        ta: parseInt(document.getElementById('ta')?.value) || 0,
        qa: parseInt(document.getElementById('qa')?.value) || 0,
        stt: parseInt(document.getElementById('stt')?.value) || 0,
        aicm: parseInt(document.getElementById('advisor')?.value) || 0 // AICM은 어드바이저 수량과 동일
    };
    
    // 수주단가 확인 (기본값이 있으므로 항상 표시)
    const totalPricing = Object.values(pricing).reduce((sum, price) => sum + price, 0);
    console.log("총 수주단가:", totalPricing);
    console.log("수주단가 상세:", pricing);
    
    // 총 수주 금액 계산 (월간)
    const totalRevenue = 
        pricing.callbot * quantities.callbot +
        pricing.chatbot * quantities.chatbot +
        pricing.advisor * quantities.advisor +
        pricing.ta * quantities.ta +
        pricing.qa * quantities.qa +
        pricing.stt * quantities.stt +
        pricing.aicm * quantities.aicm;
    
    // AWS/NCP 비용 정보
    const awsCostKRW = data.aws_cost_analysis ? data.aws_cost_analysis.total_monthly_cost_usd * 1350 : 0;
    const ncpCostKRW = data.ncp_cost_analysis ? data.ncp_cost_analysis.total_monthly_cost_krw : 0;
    
    // 인건비 추가
    const laborCost = parsePrice(document.getElementById('laborCost')?.value);
    
    // MSP 비용 정보 (인건비 포함)
    const mspData = data.msp_cost_analysis || {};
    const awsMspCosts = {
        economy: (mspData.aws_levels?.economy?.total_cost || 0) + laborCost,
        standard: (mspData.aws_levels?.standard?.total_cost || 0) + laborCost,
        premium: (mspData.aws_levels?.premium?.total_cost || 0) + laborCost
    };
    const ncpMspCosts = {
        basic: (mspData.ncp_levels?.basic?.total_cost || 0) + laborCost,
        standard: (mspData.ncp_levels?.standard?.total_cost || 0) + laborCost,
        premium: (mspData.ncp_levels?.premium?.total_cost || 0) + laborCost
    };
    
    // 수익성 분석 결과 표시
    const profitabilityHtml = `
        <div class="row mt-4">
            <div class="col-12">
                <div class="card border-success">
                    <div class="card-header bg-success text-white">
                        <h5 class="mb-0">
                            <i class="fas fa-chart-line me-2"></i>수익성 분석
                        </h5>
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-md-12 mb-3">
                                <div class="text-center p-3 border rounded bg-light">
                                    <h6 class="text-primary">월간 수주 금액</h6>
                                    <h4 class="text-success">₩${totalRevenue.toLocaleString()}</h4>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 1단계: 인프라만 -->
                        <div class="row mb-3">
                            <div class="col-12">
                                <h6 class="text-secondary mb-2">⚫ 1단계: 인프라만</h6>
                            </div>
                            <div class="col-md-6">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">AWS 인프라만</h6>
                                    <h6 class="${totalRevenue > awsCostKRW ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - awsCostKRW).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${awsCostKRW > 0 ? ((totalRevenue - awsCostKRW) / awsCostKRW * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">NCP 인프라만</h6>
                                    <h6 class="${totalRevenue > ncpCostKRW ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - ncpCostKRW).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${ncpCostKRW > 0 ? ((totalRevenue - ncpCostKRW) / ncpCostKRW * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 2단계: 인프라 + 인건비 -->
                        <div class="row mb-3">
                            <div class="col-12">
                                <h6 class="text-primary mb-2">🔵 2단계: 인프라 + 인건비</h6>
                            </div>
                            <div class="col-md-6">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">AWS 인프라 + 인건비</h6>
                                    <h6 class="${totalRevenue > (awsCostKRW + laborCost) ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - (awsCostKRW + laborCost)).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${(awsCostKRW + laborCost) > 0 ? ((totalRevenue - (awsCostKRW + laborCost)) / (awsCostKRW + laborCost) * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                            <div class="col-md-6">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">NCP 인프라 + 인건비</h6>
                                    <h6 class="${totalRevenue > (ncpCostKRW + laborCost) ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - (ncpCostKRW + laborCost)).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${(ncpCostKRW + laborCost) > 0 ? ((totalRevenue - (ncpCostKRW + laborCost)) / (ncpCostKRW + laborCost) * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 3단계: AWS MSP 옵션별 수익성 (인프라 + 인건비 + MSP) -->
                        <div class="row mb-3">
                            <div class="col-12">
                                <h6 class="text-info mb-2">🔵 3단계: AWS MSP 옵션별 (인프라 + 인건비 + MSP)</h6>
                            </div>
                            <div class="col-md-4">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">Economy</h6>
                                    <h6 class="${totalRevenue > awsMspCosts.economy ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - awsMspCosts.economy).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${awsMspCosts.economy > 0 ? ((totalRevenue - awsMspCosts.economy) / awsMspCosts.economy * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">Standard</h6>
                                    <h6 class="${totalRevenue > awsMspCosts.standard ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - awsMspCosts.standard).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${awsMspCosts.standard > 0 ? ((totalRevenue - awsMspCosts.standard) / awsMspCosts.standard * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">Premium</h6>
                                    <h6 class="${totalRevenue > awsMspCosts.premium ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - awsMspCosts.premium).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${awsMspCosts.premium > 0 ? ((totalRevenue - awsMspCosts.premium) / awsMspCosts.premium * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 3단계: NCP MSP 옵션별 수익성 (인프라 + 인건비 + MSP) -->
                        <div class="row">
                            <div class="col-12">
                                <h6 class="text-warning mb-2">🟡 3단계: NCP MSP 옵션별 (인프라 + 인건비 + MSP)</h6>
                            </div>
                            <div class="col-md-4">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">베이직</h6>
                                    <h6 class="${totalRevenue > ncpMspCosts.basic ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - ncpMspCosts.basic).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${ncpMspCosts.basic > 0 ? ((totalRevenue - ncpMspCosts.basic) / ncpMspCosts.basic * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">스탠다드</h6>
                                    <h6 class="${totalRevenue > ncpMspCosts.standard ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - ncpMspCosts.standard).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${ncpMspCosts.standard > 0 ? ((totalRevenue - ncpMspCosts.standard) / ncpMspCosts.standard * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                            <div class="col-md-4">
                                <div class="text-center p-2 border rounded">
                                    <h6 class="text-muted mb-1">프리미엄</h6>
                                    <h6 class="${totalRevenue > ncpMspCosts.premium ? 'text-success' : 'text-danger'}">
                                        ₩${(totalRevenue - ncpMspCosts.premium).toLocaleString()}
                                    </h6>
                                    <small class="text-muted">수익률: ${ncpMspCosts.premium > 0 ? ((totalRevenue - ncpMspCosts.premium) / ncpMspCosts.premium * 100).toFixed(1) : 0}%</small>
                                </div>
                            </div>
                        </div>
                        
                        <div class="row mt-3">
                            <div class="col-12">
                                <h6>수주단가 상세 내역</h6>
                                <div class="table-responsive">
                                    <table class="table table-sm table-striped">
                                        <thead>
                                            <tr>
                                                <th>서비스</th>
                                                <th>수량</th>
                                                <th>단가</th>
                                                <th>합계</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${pricing.callbot > 0 ? `<tr><td>콜봇</td><td>${quantities.callbot}채널</td><td>₩${pricing.callbot.toLocaleString()}</td><td>₩${(pricing.callbot * quantities.callbot).toLocaleString()}</td></tr>` : ''}
                                            ${pricing.chatbot > 0 ? `<tr><td>챗봇</td><td>${quantities.chatbot}채널</td><td>₩${pricing.chatbot.toLocaleString()}</td><td>₩${(pricing.chatbot * quantities.chatbot).toLocaleString()}</td></tr>` : ''}
                                            ${pricing.advisor > 0 ? `<tr><td>어드바이저</td><td>${quantities.advisor}명</td><td>₩${pricing.advisor.toLocaleString()}</td><td>₩${(pricing.advisor * quantities.advisor).toLocaleString()}</td></tr>` : ''}
                                            ${pricing.ta > 0 ? `<tr><td>TA</td><td>${quantities.ta}명</td><td>₩${pricing.ta.toLocaleString()}</td><td>₩${(pricing.ta * quantities.ta).toLocaleString()}</td></tr>` : ''}
                                            ${pricing.qa > 0 ? `<tr><td>QA</td><td>${quantities.qa}명</td><td>₩${pricing.qa.toLocaleString()}</td><td>₩${(pricing.qa * quantities.qa).toLocaleString()}</td></tr>` : ''}
                                            ${pricing.stt > 0 ? `<tr><td>STT</td><td>${quantities.stt}채널</td><td>₩${pricing.stt.toLocaleString()}</td><td>₩${(pricing.stt * quantities.stt).toLocaleString()}</td></tr>` : ''}
                                            ${pricing.aicm > 0 ? `<tr><td>AICM</td><td>${quantities.aicm}명</td><td>₩${pricing.aicm.toLocaleString()}</td><td>₩${(pricing.aicm * quantities.aicm).toLocaleString()}</td></tr>` : ''}
                                            <tr class="table-warning fw-bold">
                                                <td colspan="3">총 수주 금액</td>
                                                <td>₩${totalRevenue.toLocaleString()}</td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 수익성 분석 수식 설명 -->
                        <div class="row mt-4">
                            <div class="col-12">
                                <div class="card border-light bg-light">
                                    <div class="card-header bg-secondary text-white">
                                        <h6 class="mb-0">
                                            <i class="fas fa-calculator me-2"></i>수익성 분석 계산 수식
                                        </h6>
                                    </div>
                                    <div class="card-body">
                                        <div class="row">
                                            <div class="col-md-6">
                                                <h6 class="text-primary">📊 월간 수주 금액 계산</h6>
                                                <div class="small text-muted mb-3">
                                                    <strong>수식:</strong> (서비스별 단가 × 수량)의 합계<br>
                                                    <div class="mt-2">
                                                        ${quantities.callbot > 0 ? `• 콜봇: ₩${pricing.callbot.toLocaleString()} × ${quantities.callbot}채널 = ₩${(pricing.callbot * quantities.callbot).toLocaleString()}<br>` : ''}
                                                        ${quantities.chatbot > 0 ? `• 챗봇: ₩${pricing.chatbot.toLocaleString()} × ${quantities.chatbot}채널 = ₩${(pricing.chatbot * quantities.chatbot).toLocaleString()}<br>` : ''}
                                                        ${quantities.advisor > 0 ? `• 어드바이저: ₩${pricing.advisor.toLocaleString()} × ${quantities.advisor}명 = ₩${(pricing.advisor * quantities.advisor).toLocaleString()}<br>` : ''}
                                                        ${quantities.ta > 0 ? `• TA: ₩${pricing.ta.toLocaleString()} × ${quantities.ta}명 = ₩${(pricing.ta * quantities.ta).toLocaleString()}<br>` : ''}
                                                        ${quantities.qa > 0 ? `• QA: ₩${pricing.qa.toLocaleString()} × ${quantities.qa}명 = ₩${(pricing.qa * quantities.qa).toLocaleString()}<br>` : ''}
                                                        ${quantities.stt > 0 ? `• STT: ₩${pricing.stt.toLocaleString()} × ${quantities.stt}채널 = ₩${(pricing.stt * quantities.stt).toLocaleString()}<br>` : ''}
                                                        ${quantities.aicm > 0 ? `• AICM: ₩${pricing.aicm.toLocaleString()} × ${quantities.aicm}명 = ₩${(pricing.aicm * quantities.aicm).toLocaleString()}<br>` : ''}
                                                        <strong class="text-success">= 총 ₩${totalRevenue.toLocaleString()}</strong>
                                                    </div>
                                                </div>
                                            </div>
                                            <div class="col-md-6">
                                                <h6 class="text-info">💰 MSP 비용 포함 수익성 계산</h6>
                                                <div class="small text-muted mb-3">
                                                    <strong>총비용 = 인프라비용 + MSP비용 + 인건비</strong><br><br>
                                                    <strong>AWS MSP 옵션별:</strong><br>
                                                    • Economy: ₩${totalRevenue.toLocaleString()} - ₩${awsMspCosts.economy.toLocaleString()} = ₩${(totalRevenue - awsMspCosts.economy).toLocaleString()}<br>
                                                    • Standard: ₩${totalRevenue.toLocaleString()} - ₩${awsMspCosts.standard.toLocaleString()} = ₩${(totalRevenue - awsMspCosts.standard).toLocaleString()}<br>
                                                    • Premium: ₩${totalRevenue.toLocaleString()} - ₩${awsMspCosts.premium.toLocaleString()} = ₩${(totalRevenue - awsMspCosts.premium).toLocaleString()}
                                                </div>
                                                <div class="small text-muted">
                                                    <strong>NCP MSP 옵션별:</strong><br>
                                                    • 베이직: ₩${totalRevenue.toLocaleString()} - ₩${ncpMspCosts.basic.toLocaleString()} = ₩${(totalRevenue - ncpMspCosts.basic).toLocaleString()}<br>
                                                    • 스탠다드: ₩${totalRevenue.toLocaleString()} - ₩${ncpMspCosts.standard.toLocaleString()} = ₩${(totalRevenue - ncpMspCosts.standard).toLocaleString()}<br>
                                                    • 프리미엄: ₩${totalRevenue.toLocaleString()} - ₩${ncpMspCosts.premium.toLocaleString()} = ₩${(totalRevenue - ncpMspCosts.premium).toLocaleString()}
                                                </div>
                                            </div>
                                        </div>
                                        
                                        <div class="row mt-3">
                                            <div class="col-12">
                                                <div class="alert alert-warning mb-3">
                                                    <small>
                                                        <i class="fas fa-info-circle me-1"></i>
                                                        <strong>수익률 계산식:</strong> (순수익 ÷ 총비용) × 100%<br>
                                                        <strong>AICM 적용:</strong> 어드바이저 수량(${quantities.advisor}명)과 동일하게 계산됨
                                                    </small>
                                                </div>
                                                
                                                <!-- 견적 조언 및 팁 -->
                                                <div class="alert alert-success mb-0">
                                                    <h6 class="alert-heading">
                                                        <i class="fas fa-lightbulb me-2"></i>견적 조언 및 팁
                                                    </h6>
                                                    <ul class="mb-0 small">
                                                        ${generatePricingAdvice(totalRevenue, awsCostKRW, ncpCostKRW, awsMspCosts, ncpMspCosts, quantities, pricing, laborCost).map(tip => `<li>${tip}</li>`).join('')}
                                                    </ul>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // 수익성 분석 섹션을 전용 영역에 표시
    const profitabilitySection = document.querySelector('#profitabilitySection');
    if (profitabilitySection) {
        profitabilitySection.innerHTML = profitabilityHtml;
        profitabilitySection.style.display = 'block';
    }
    
    console.log("=== 수익성 분석 표시 완료 ===");
}


// 저장된 프로젝트 목록 가져오기
function getStoredProjects() {
    try {
        const projects = localStorage.getItem('ecp_projects');
        return projects ? JSON.parse(projects) : [];
    } catch (error) {
        console.error('프로젝트 목록 로드 오류:', error);
        return [];
    }
}

// 현재 입력값 수집
function getCurrentQuantities() {
    return {
        callbot: parseInt(document.getElementById('callbot')?.value) || 0,
        chatbot: parseInt(document.getElementById('chatbot')?.value) || 0,
        advisor: parseInt(document.getElementById('advisor')?.value) || 0,
        stt: parseInt(document.getElementById('stt')?.value) || 0,
        tts: parseInt(document.getElementById('tts')?.value) || 0,
        ta: parseInt(document.getElementById('ta')?.value) || 0,
        qa: parseInt(document.getElementById('qa')?.value) || 0
    };
}

// 현재 수주단가 수집
function getCurrentPricing() {
    return {
        callbot: parsePrice(document.getElementById('priceCallbot')?.value),
        chatbot: parsePrice(document.getElementById('priceChatbot')?.value),
        advisor: parsePrice(document.getElementById('priceAdvisor')?.value),
        ta: parsePrice(document.getElementById('priceTA')?.value),
        qa: parsePrice(document.getElementById('priceQA')?.value),
        stt: parsePrice(document.getElementById('priceSTT')?.value),
        aicm: parsePrice(document.getElementById('priceAICM')?.value),
        labor: parsePrice(document.getElementById('laborCost')?.value)
    };
}

// 현재 프로젝트 저장
function saveCurrentProject() {
    try {
        const projectTitle = document.getElementById('projectTitle')?.value?.trim();
        
        if (!projectTitle) {
            alert('프로젝트 제목을 입력해주세요.');
            return;
        }
        
        const projectData = {
            id: Date.now(),
            projectTitle: projectTitle,
            createdAt: new Date().toISOString(),
            quantities: getCurrentQuantities(),
            pricing: getCurrentPricing()
        };
        
        const projects = getStoredProjects();
        projects.push(projectData);
        localStorage.setItem('ecp_projects', JSON.stringify(projects));
        
        alert(`프로젝트 "${projectTitle}"이(가) 저장되었습니다.`);
        console.log('프로젝트 저장 완료:', projectData);
        
    } catch (error) {
        console.error('프로젝트 저장 오류:', error);
        alert('프로젝트 저장 중 오류가 발생했습니다.');
    }
}

// 수량 데이터 로드
function loadQuantities(quantities) {
    Object.keys(quantities).forEach(key => {
        const element = document.getElementById(key);
        if (element) {
            element.value = quantities[key] || 0;
        }
    });
}

// 수주단가 데이터 로드
function loadPricing(pricing) {
    Object.keys(pricing).forEach(key => {
        let elementId;
        if (key === 'labor') {
            elementId = 'laborCost';
        } else {
            elementId = `price${key.charAt(0).toUpperCase() + key.slice(1)}`;
        }
        
        const element = document.getElementById(elementId);
        if (element) {
            element.value = (pricing[key] || 0).toLocaleString();
        }
    });
}

// 프로젝트 불러오기
function loadProject(projectId) {
    try {
        const projects = getStoredProjects();
        const project = projects.find(p => p.id === projectId);
        
        if (!project) {
            alert('프로젝트를 찾을 수 없습니다.');
            return;
        }
        
        // 제목 로드
        document.getElementById('projectTitle').value = project.projectTitle;
        
        // 수량 로드
        loadQuantities(project.quantities);
        
        // 수주단가 로드
        loadPricing(project.pricing);
        
        // 모달 닫기
        const modal = bootstrap.Modal.getInstance(document.getElementById('loadProjectModal'));
        if (modal) {
            modal.hide();
        }
        
        alert(`프로젝트 "${project.projectTitle}"을(를) 불러왔습니다.`);
        console.log('프로젝트 로드 완료:', project);
        
    } catch (error) {
        console.error('프로젝트 로드 오류:', error);
        alert('프로젝트 불러오기 중 오류가 발생했습니다.');
    }
}

// 프로젝트 삭제
function deleteProject(projectId) {
    try {
        if (!confirm('이 프로젝트를 삭제하시겠습니까?')) {
            return;
        }
        
        const projects = getStoredProjects();
        const filteredProjects = projects.filter(p => p.id !== projectId);
        localStorage.setItem('ecp_projects', JSON.stringify(filteredProjects));
        
        // 프로젝트 목록 새로고침
        updateProjectList();
        
        alert('프로젝트가 삭제되었습니다.');
        
    } catch (error) {
        console.error('프로젝트 삭제 오류:', error);
        alert('프로젝트 삭제 중 오류가 발생했습니다.');
    }
}

// 모든 프로젝트 삭제
function clearAllProjects() {
    try {
        if (!confirm('모든 저장된 프로젝트를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.')) {
            return;
        }
        
        localStorage.removeItem('ecp_projects');
        updateProjectList();
        
        alert('모든 프로젝트가 삭제되었습니다.');
        
    } catch (error) {
        console.error('전체 프로젝트 삭제 오류:', error);
        alert('프로젝트 삭제 중 오류가 발생했습니다.');
    }
}
// 프로젝트 목록 업데이트
function updateProjectList() {
    const projects = getStoredProjects();
    const projectList = document.getElementById('projectList');
    const noProjectsMessage = document.getElementById('noProjectsMessage');
    
    if (projects.length === 0) {
        projectList.innerHTML = '';
        noProjectsMessage.style.display = 'block';
        return;
    }
    
    noProjectsMessage.style.display = 'none';
    
    // 최신 순으로 정렬
    projects.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    projectList.innerHTML = projects.map(project => {
        const createdDate = new Date(project.createdAt).toLocaleDateString('ko-KR');
        const quantities = project.quantities;
        const quantitySummary = [
            quantities.callbot > 0 ? `콜봇: ${quantities.callbot}` : null,
            quantities.chatbot > 0 ? `챗봇: ${quantities.chatbot}` : null,
            quantities.advisor > 0 ? `어드바이저: ${quantities.advisor}` : null,
            quantities.ta > 0 ? `TA: ${quantities.ta}` : null,
            quantities.qa > 0 ? `QA: ${quantities.qa}` : null,
            quantities.stt > 0 ? `STT: ${quantities.stt}` : null
        ].filter(item => item).join(', ');
        
        return `
            <div class="list-group-item list-group-item-action">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="flex-grow-1" onclick="loadProject(${project.id})" style="cursor: pointer;">
                        <h6 class="mb-1">${project.projectTitle}</h6>
                        <p class="mb-1 small text-muted">${quantitySummary || '수량 정보 없음'}</p>
                        <small class="text-muted">${createdDate}</small>
                    </div>
                    <button type="button" class="btn btn-outline-danger btn-sm" onclick="event.stopPropagation(); deleteProject(${project.id})">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// 프로젝트 불러오기 모달 표시
function showLoadProjectModal() {
    updateProjectList();
    const modal = new bootstrap.Modal(document.getElementById('loadProjectModal'));
    modal.show();
}

// 가격 입력 필드 포맷팅 이벤트 리스너 추가
document.addEventListener('DOMContentLoaded', function() {
    // 모든 가격 입력 필드에 포맷팅 적용
    const priceInputs = document.querySelectorAll('.price-input');
    
    priceInputs.forEach(input => {
        // 입력 시 쉼표 자동 추가
        input.addEventListener('input', function() {
            let value = this.value.replace(/,/g, '');
            if (value && !isNaN(value)) {
                this.value = parseInt(value).toLocaleString();
            }
        });
        
        // 포커스 시 쉼표 제거 (편집 용이)
        input.addEventListener('focus', function() {
            this.value = this.value.replace(/,/g, '');
        });
        
        // 포커스 아웃 시 쉼표 추가
        input.addEventListener('blur', function() {
            let value = this.value.replace(/,/g, '');
            if (value && !isNaN(value)) {
                this.value = parseInt(value).toLocaleString();
            }
        });
    });
});

// ==================== 여분 사양 분석 기능 ====================

// 여분 사양 분석 표시 함수
function displaySurplusAnalysis(data) {
    console.log("=== 여분 사양 분석 시작 ===");
    
    // 할당된 총 사양 계산
    const allocated = calculateAllocatedResources(data.hardware_specification);
    const required = calculateRequiredResources(data.resources);
    
    // 여분 계산 (정수로 반올림)
    const surplus = {
        cpu: Math.round(allocated.cpu - required.cpu),
        ram: Math.round(allocated.ram - required.ram),
        gpu: Math.round((allocated.gpu - required.gpu) * 10) / 10,
        storage: Math.round((allocated.storage - required.storage) * 10) / 10
    };
    
    // 서버 용량 기반 추가 가능한 서비스 계산
    const additionalCapacity = calculateAdditionalServiceCapacityFromServers(data.hardware_specification);
    
    const surplusHtml = `
        <div class="row mt-4">
            <div class="col-12">
                <div class="card border-info">
                    <div class="card-header bg-info text-white">
                        <h5 class="mb-0">
                            <i class="fas fa-plus-circle me-2"></i>할당 여분 사양 분석
                        </h5>
                    </div>
                    <div class="card-body">
                        <!-- 여분 사양 표시 -->
                        <div class="row mb-4">
                            <div class="col-md-3">
                                <div class="text-center p-3 border rounded ${surplus.cpu > 0 ? 'bg-light' : ''}">
                                    <h6 class="text-primary">🖥️ CPU 여분</h6>
                                    <h5 class="${surplus.cpu > 0 ? 'text-success' : 'text-muted'}">
                                        ${surplus.cpu > 0 ? '+' : ''}${surplus.cpu} 코어
                                    </h5>
                                    <small class="text-muted">할당: ${allocated.cpu}코어, 필요: ${required.cpu}코어</small>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="text-center p-3 border rounded ${surplus.ram > 0 ? 'bg-light' : ''}">
                                    <h6 class="text-primary">🧠 RAM 여분</h6>
                                    <h5 class="${surplus.ram > 0 ? 'text-success' : 'text-muted'}">
                                        ${surplus.ram > 0 ? '+' : ''}${surplus.ram} GB
                                    </h5>
                                    <small class="text-muted">할당: ${allocated.ram}GB, 필요: ${required.ram}GB</small>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="text-center p-3 border rounded ${surplus.gpu > 0 ? 'bg-light' : ''}">
                                    <h6 class="text-primary">🎮 GPU 여분</h6>
                                    <h5 class="${surplus.gpu > 0 ? 'text-success' : 'text-muted'}">
                                        ${surplus.gpu > 0 ? '+' : ''}${surplus.gpu.toFixed(1)} 개
                                    </h5>
                                    <small class="text-muted">할당: ${allocated.gpu}개, 필요: ${required.gpu.toFixed(1)}개</small>
                                </div>
                            </div>
                            <div class="col-md-3">
                                <div class="text-center p-3 border rounded ${surplus.storage > 0 ? 'bg-light' : ''}">
                                    <h6 class="text-primary">💾 스토리지 여분</h6>
                                    <h5 class="${surplus.storage > 0 ? 'text-success' : 'text-muted'}">
                                        ${surplus.storage > 0 ? '+' : ''}${surplus.storage.toFixed(1)} TB
                                    </h5>
                                    <small class="text-muted">할당: ${allocated.storage.toFixed(1)}TB, 필요: ${required.storage.toFixed(1)}TB</small>
                                </div>
                            </div>
                        </div>
                        
                        <!-- 추가 서비스 가능량 -->
                        ${Object.values(additionalCapacity).some(cap => cap > 0) ? `
                        <div class="row">
                            <div class="col-12">
                                <div class="alert alert-success">
                                    <h6 class="alert-heading">
                                        <i class="fas fa-chart-line me-2"></i>여분으로 추가 가능한 서비스
                                    </h6>
                                    <div class="row">
                                        ${additionalCapacity.callbot > 0 ? `
                                        <div class="col-md-4 mb-2">
                                            <strong>콜봇:</strong> <span class="text-success">+${additionalCapacity.callbot}채널</span> 추가 가능
                                        </div>
                                        ` : ''}
                                        ${additionalCapacity.chatbot > 0 ? `
                                        <div class="col-md-4 mb-2">
                                            <strong>챗봇:</strong> <span class="text-success">+${additionalCapacity.chatbot}채널</span> 추가 가능
                                        </div>
                                        ` : ''}
                                        ${additionalCapacity.advisor > 0 ? `
                                        <div class="col-md-4 mb-2">
                                            <strong>어드바이저:</strong> <span class="text-success">+${additionalCapacity.advisor}명</span> 추가 가능
                                        </div>
                                        ` : ''}
                                        ${additionalCapacity.ta > 0 ? `
                                        <div class="col-md-4 mb-2">
                                            <strong>TA:</strong> <span class="text-success">+${additionalCapacity.ta}명</span> 추가 가능
                                        </div>
                                        ` : ''}
                                        ${additionalCapacity.qa > 0 ? `
                                        <div class="col-md-4 mb-2">
                                            <strong>QA:</strong> <span class="text-success">+${additionalCapacity.qa}명</span> 추가 가능
                                        </div>
                                        ` : ''}
                                        ${additionalCapacity.stt > 0 ? `
                                        <div class="col-md-4 mb-2">
                                            <strong>STT:</strong> <span class="text-success">+${additionalCapacity.stt}채널</span> 추가 가능
                                        </div>
                                        ` : ''}
                                    </div>
                                    <small class="text-muted">
                                        <i class="fas fa-info-circle me-1"></i>
                                        현재 할당된 인스턴스에서 추가 비용 없이 확장 가능한 용량입니다.
                                    </small>
                                </div>
                            </div>
                        </div>
                        ` : `
                        <div class="row">
                            <div class="col-12">
                                <div class="alert alert-info">
                                    <small>
                                        <i class="fas fa-check-circle me-1"></i>
                                        현재 사양이 최적으로 할당되어 여분이 거의 없습니다.
                                    </small>
                                </div>
                            </div>
                        </div>
                        `}
                    </div>
                </div>
            </div>
        </div>
    `;
    
    // 수익성 분석 다음에 여분 분석 추가
    const profitabilitySection = document.querySelector('#profitabilitySection');
    if (profitabilitySection && profitabilitySection.parentNode) {
        // 기존 여분 분석 제거 (중복 방지)
        const existingSurplus = document.querySelector('.surplus-analysis');
        if (existingSurplus) {
            existingSurplus.remove();
        }
        
        const surplusDiv = document.createElement('div');
        surplusDiv.className = 'surplus-analysis';
        surplusDiv.innerHTML = surplusHtml;
        profitabilitySection.parentNode.insertBefore(surplusDiv, profitabilitySection.nextSibling);
    }
    
    console.log("=== 여분 사양 분석 표시 완료 ===");
}

// 할당된 총 리소스 계산 (인프라 서버 제외)
function calculateAllocatedResources(hardwareSpec) {
    let totalCPU = 0, totalRAM = 0, totalGPU = 0, totalStorage = 0;
    
    // GPU 서버만 계산 (서비스 전용)
    if (hardwareSpec.gpu_servers) {
        hardwareSpec.gpu_servers.forEach(server => {
            totalCPU += server.cpu_cores * server.count;
            totalRAM += server.ram_gb * server.count;
            totalGPU += server.gpu_per_server * server.count;
            totalStorage += server.storage_nvme_tb * server.count;
        });
    }
    
    // CPU 서버만 계산 (서비스 전용)
    if (hardwareSpec.cpu_servers) {
        hardwareSpec.cpu_servers.forEach(server => {
            totalCPU += server.cpu_cores * server.count;
            totalRAM += server.ram_gb * server.count;
            totalStorage += (server.storage_ssd_tb || 0.5) * server.count;
        });
    }
    
    // 인프라 서버는 제외 (공통 서비스 서버는 가용 리소스로 계산하지 않음)
    
    return {
        cpu: totalCPU,
        ram: totalRAM,
        gpu: totalGPU,
        storage: totalStorage
    };
}

// 필요한 총 리소스 계산
function calculateRequiredResources(resources) {
    return {
        cpu: resources.cpu.total || 0,
        ram: resources.actual_memory_gb || 0,
        gpu: resources.gpu.total || 0,
        storage: resources.storage.with_backup_tb || 0
    };
}

// 여분으로 추가 가능한 서비스 용량 계산
function calculateAdditionalServiceCapacity(surplus) {
    // 서비스별 리소스 요구량 (대략적인 추정)
    const serviceRequirements = {
        callbot: { cpu: 0.5, ram: 1, gpu: 0.1 }, // 콜봇 1채널당 필요 리소스
        chatbot: { cpu: 0.3, ram: 0.8, gpu: 0.05 }, // 챗봇 1채널당 필요 리소스
        advisor: { cpu: 2, ram: 4, gpu: 0.2 }, // 어드바이저 1명당 필요 리소스
        ta: { cpu: 1, ram: 2, gpu: 0 }, // TA 1명당 필요 리소스
        qa: { cpu: 0.5, ram: 1, gpu: 0 }, // QA 1명당 필요 리소스
        stt: { cpu: 1, ram: 2, gpu: 0 } // STT 1채널당 필요 리소스
    };
    
    const additionalCapacity = {};
    
    Object.keys(serviceRequirements).forEach(service => {
        const req = serviceRequirements[service];
        
        // 각 리소스별로 제한 요소 찾기
        const limits = [];
        if (req.cpu > 0) limits.push(Math.floor(surplus.cpu / req.cpu));
        if (req.ram > 0) limits.push(Math.floor(surplus.ram / req.ram));
        if (req.gpu > 0) limits.push(Math.floor(surplus.gpu / req.gpu));
        
        // 가장 제한적인 리소스 기준으로 추가 가능량 계산
        additionalCapacity[service] = limits.length > 0 ? Math.max(0, Math.min(...limits)) : 0;
    });
    
    return additionalCapacity;
}

// 서버 용량 기반 추가 가능한 서비스 계산
function calculateAdditionalServiceCapacityFromServers(hardwareSpec) {
    const additionalCapacity = {
        callbot: 0,
        chatbot: 0,
        advisor: 0,
        ta: 0,
        qa: 0,
        stt: 0
    };
    
    // 현재 입력된 수량 가져오기
    const currentQuantities = {
        callbot: parseInt(document.getElementById('callbot')?.value) || 0,
        chatbot: parseInt(document.getElementById('chatbot')?.value) || 0,
        advisor: parseInt(document.getElementById('advisor')?.value) || 0,
        ta: parseInt(document.getElementById('ta')?.value) || 0,
        qa: parseInt(document.getElementById('qa')?.value) || 0,
        stt: parseInt(document.getElementById('stt')?.value) || 0
    };
    
    // GPU 서버별 추가 용량 계산
    if (hardwareSpec.gpu_servers) {
        hardwareSpec.gpu_servers.forEach(server => {
            if (server.type.includes('TTS')) {
                // TTS 서버: 콜봇 전용 (1GPU당 약 100채널)
                const maxCallbotPerServer = server.gpu_per_server * 100;
                const totalMaxCallbot = maxCallbotPerServer * server.count;
                additionalCapacity.callbot += Math.max(0, totalMaxCallbot - currentQuantities.callbot);
            }
            
            if (server.type.includes('NLP')) {
                // NLP 서버: 콜봇, 챗봇, 어드바이저 처리 (1GPU당 200채널)
                const maxChannelsPerGPU = 200;
                const totalMaxChannels = server.gpu_per_server * server.count * maxChannelsPerGPU;
                const currentUsage = currentQuantities.callbot + currentQuantities.chatbot + currentQuantities.advisor;
                const remaining = Math.max(0, totalMaxChannels - currentUsage);
                
                // 남은 용량을 서비스별로 분배
                additionalCapacity.callbot += Math.floor(remaining * 0.5);
                additionalCapacity.chatbot += Math.floor(remaining * 0.3);
                additionalCapacity.advisor += Math.floor(remaining * 0.2);
            }
            
            if (server.type.includes('AICM')) {
                // AICM 서버: 어드바이저 전용 (1GPU당 50명)
                const maxAdvisorPerGPU = 50;
                const totalMaxAdvisor = server.gpu_per_server * server.count * maxAdvisorPerGPU;
                additionalCapacity.advisor += Math.max(0, totalMaxAdvisor - currentQuantities.advisor);
            }
        });
    }
    
    // CPU 서버 기반 계산
    if (hardwareSpec.cpu_servers) {
        hardwareSpec.cpu_servers.forEach(server => {
            if (server.type.includes('STT')) {
                // STT 서버: 1코어당 6.5채널
                const maxSTTChannels = server.cpu_cores * server.count * 6.5;
                additionalCapacity.stt += Math.max(0, Math.floor(maxSTTChannels - currentQuantities.stt));
            }
            
            if (server.type.includes('TA')) {
                // TA 서버: 1코어당 약 1명
                const maxTA = server.cpu_cores * server.count;
                additionalCapacity.ta += Math.max(0, maxTA - currentQuantities.ta);
            }
        });
    }
    
    // QA는 별도 서버가 없으므로 기존 서비스 서버의 여분 CPU로만 처리
    // (인프라 서버는 공통 서비스 전용이므로 제외)
    
    return additionalCapacity;
}

// ==================== 샘플 프로젝트 생성 기능 ====================

// 11개 규모별 샘플 프로젝트 생성 및 저장
async function createSampleProjects() {
    try {
        // 서버에서 샘플 프로젝트 데이터 가져오기
        const response = await fetch('/api/create-sample-projects', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        });
        
        const data = await response.json();
        
        if (data.success) {
            // 기존 프로젝트 가져오기
            let existingProjects = [];
            try {
                const stored = localStorage.getItem('ecp_projects');
                if (stored) {
                    existingProjects = JSON.parse(stored);
                }
            } catch (e) {
                console.error('기존 프로젝트 로드 오류:', e);
            }
            
            // 새 프로젝트 추가
            const allProjects = [...existingProjects, ...data.projects];
            
            // localStorage에 저장
            localStorage.setItem('ecp_projects', JSON.stringify(allProjects));
            
            console.log('✅ 11개 규모별 샘플 프로젝트가 성공적으로 저장되었습니다!');
            console.log('저장된 프로젝트:', data.projects.map(p => p.projectTitle));
            
            alert('11개 규모별 샘플 프로젝트가 성공적으로 저장되었습니다!\n"불러오기" 버튼을 클릭해서 확인해보세요.');
            
            return true;
        } else {
            console.error('샘플 프로젝트 생성 실패:', data.error);
            alert('샘플 프로젝트 생성에 실패했습니다: ' + data.error);
            return false;
        }
        
    } catch (error) {
        console.error('샘플 프로젝트 생성 오류:', error);
        alert('샘플 프로젝트 생성 중 오류가 발생했습니다: ' + error.message);
        return false;
    }
}

// 수동으로 샘플 프로젝트 생성 (버튼 클릭 시)
window.createSampleProjects = createSampleProjects;

