@echo off
setlocal
cd /d "%~dp0"

if exist "%~dp0runtime\bin\javaw.exe" (
    start "" "%~dp0runtime\bin\javaw.exe" -jar "%~dp0app\azani-isp-system-1.0.0.jar"
) else (
    start "" javaw -jar "%~dp0app\azani-isp-system-1.0.0.jar"
)
endlocal
