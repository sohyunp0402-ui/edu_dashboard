@echo off
chcp 65001 > nul
set "NEXT_PUBLIC_DASHBOARD_PREVIEW=1"
echo [Preview] Opening the dashboard without login. Changes are not saved.
call "%~dp0Run.bat"
