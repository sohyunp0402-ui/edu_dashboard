@echo off
setlocal EnableDelayedExpansion
chcp 65001 > nul
title 교육 대시보드
cd /d "%~dp0"

call "%~dp0git_pull.bat" /quiet
if errorlevel 1 (
  echo.
  echo [실행 중단] 업데이트가 완료되지 않아 앱을 시작하지 않습니다.
  pause
  exit /b 1
)

set "INSTALL_NEEDED="
if not exist "node_modules\.bin\next.cmd" set "INSTALL_NEEDED=1"
set "LOCK_HASH="
if exist "package-lock.json" (
  for /f "delims=" %%H in ('git hash-object package-lock.json 2^>nul') do set "LOCK_HASH=%%H"
)
if defined LOCK_HASH (
  if not exist "node_modules\.edu-dashboard-lock-hash" (
    set "INSTALL_NEEDED=1"
  ) else (
    set /p "INSTALLED_LOCK_HASH="<"node_modules\.edu-dashboard-lock-hash"
    if not "!INSTALLED_LOCK_HASH!"=="!LOCK_HASH!" set "INSTALL_NEEDED=1"
  )
)

if defined INSTALL_NEEDED (
  echo [설치 1/2] 필요한 패키지 버전을 확인하고 설치합니다.
  echo 다운로드와 압축 해제 중에는 잠시 출력이 없을 수 있습니다.
  echo.
  call npm.cmd install --loglevel=info --progress=true --no-audit --no-fund
  if errorlevel 1 (
    echo.
    echo [설치 실패] 위에 표시된 npm 오류를 확인해 주세요.
    pause
    exit /b 1
  )
  if defined LOCK_HASH (
    for /f "delims=" %%H in ('git hash-object package-lock.json 2^>nul') do set "LOCK_HASH=%%H"
    >"node_modules\.edu-dashboard-lock-hash" echo !LOCK_HASH!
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
