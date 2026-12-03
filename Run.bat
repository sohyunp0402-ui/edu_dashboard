@echo off
chcp 65001 > nul
title 교육 대시보드
cd /d "%~dp0"

if not exist "node_modules\.bin\next.cmd" (
  echo [설치 1/2] Next.js, React 등 앱에 필요한 패키지를 내려받고 설치합니다.
  echo 다운로드와 압축 해제 중에는 잠시 출력이 없을 수 있습니다.
  echo.
  call npm.cmd install --loglevel=info --progress=true --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo [설치 실패] 위에 표시된 npm 오류를 확인해 주세요.
    pause
    exit /b 1
  )
  echo.
  echo [설치 2/2] 필요한 패키지 설치가 완료되었습니다.
)

if not exist ".env.local" (
  echo.
  echo [미리보기] Supabase 설정 없이 화면을 엽니다. 데이터는 저장되지 않습니다.
)

echo.
echo 교육 대시보드를 시작합니다.
echo 잠시 후 브라우저가 자동으로 열립니다: http://localhost:3000
echo 이 창을 닫으면 앱이 꺼집니다.
echo.

start "" cmd /c "timeout /t 5 /nobreak > nul & start http://localhost:3000"
call npm.cmd run dev

echo.
echo 앱이 종료되었습니다.
pause
