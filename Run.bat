@echo off
chcp 65001 > nul
title 교육 대시보드
cd /d "%~dp0"

if not exist node_modules (
  echo 처음 실행이라 필요한 파일을 설치합니다. 몇 분 걸릴 수 있어요...
  call npm.cmd install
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
