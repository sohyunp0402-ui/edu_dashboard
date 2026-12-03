@echo off
setlocal
chcp 65001 > nul
cd /d "%~dp0"
set "RESULT=0"

where git > nul 2>&1
if errorlevel 1 (
  echo [업데이트 건너뜀] Git 명령이 없습니다. Git for Windows를 설치하면 자동 업데이트를 사용할 수 있습니다.
  goto finish
)

if not exist ".git" (
  echo [업데이트 건너뜀] Git 저장소가 아닙니다. GitHub에서 clone한 폴더에서 실행해 주세요.
  goto finish
)

echo [업데이트] GitHub에서 최신 코드를 확인합니다...
set "GIT_TERMINAL_PROMPT=0"
git pull --ff-only
if errorlevel 1 (
  echo.
  echo [업데이트 실패] 로컬 수정 사항이나 네트워크 상태를 확인해 주세요. 파일은 덮어쓰지 않았습니다.
  set "RESULT=1"
) else (
  echo [업데이트 완료] 최신 코드가 준비되었습니다.
)

:finish
if /i not "%~1"=="/quiet" pause
exit /b %RESULT%
