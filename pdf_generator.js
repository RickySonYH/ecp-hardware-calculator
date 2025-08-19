const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

async function generatePDF(url, outputPath, options = {}) {
    const browser = await chromium.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    });
    
    try {
        const page = await browser.newPage();
        
        // 페이지 로드 및 대기
        await page.goto(url, { 
            waitUntil: 'networkidle',
            timeout: 30000 
        });
        
        // 차트 렌더링 완료 대기 (더 관대한 타임아웃)
        await page.waitForTimeout(2000);
        
        // 차트 로딩 대기 (타임아웃 증가 및 오류 처리)
        try {
            await page.waitForFunction(() => {
                const charts = document.querySelectorAll('canvas');
                if (charts.length === 0) return true; // 차트가 없으면 통과
                return Array.from(charts).some(canvas => canvas.width > 0); // 하나라도 로드되면 통과
            }, { timeout: 15000 });
        } catch (error) {
            console.log('차트 로딩 타임아웃, 계속 진행:', error.message);
        }
        
        // 추가 안정화 대기
        await page.waitForTimeout(1000);
        
        // PDF 생성 옵션 (세로 형태, 여백 최소화)
        const pdfOptions = {
            format: 'A4',
            landscape: false, // 세로 형태
            printBackground: true,
            margin: {
                top: '0.5cm',
                bottom: '0.5cm',
                left: '0.5cm',
                right: '0.5cm'
            },
            preferCSSPageSize: true,
            ...options
        };
        
        // PDF 생성
        const pdfBuffer = await page.pdf(pdfOptions);
        
        // 파일 저장
        fs.writeFileSync(outputPath, pdfBuffer);
        
        console.log(`PDF 생성 완료: ${outputPath}`);
        return true;
        
    } catch (error) {
        console.error('PDF 생성 오류:', error);
        return false;
    } finally {
        await browser.close();
    }
}

// 명령행 인자 처리
async function main() {
    const args = process.argv.slice(2);
    
    if (args.length < 2) {
        console.error('사용법: node pdf_generator.js <URL> <OUTPUT_PATH> [OPTIONS]');
        process.exit(1);
    }
    
    const url = args[0];
    const outputPath = args[1];
    const options = args[2] ? JSON.parse(args[2]) : {};
    
    console.log(`PDF 생성 시작: ${url} -> ${outputPath}`);
    
    const success = await generatePDF(url, outputPath, options);
    
    if (success) {
        console.log('PDF 생성 성공');
        process.exit(0);
    } else {
        console.error('PDF 생성 실패');
        process.exit(1);
    }
}

// 직접 실행 시
if (require.main === module) {
    main();
}

module.exports = { generatePDF };
