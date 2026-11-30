@echo off
setlocal
cd /d "%~dp0"

if exist "%~dp0runtime\bin\javaw.exe" (
    start "" "%~dp0runtime\bin\javaw.exe" -jar "%~dp0app\azani-isp-system-1.0.0.jar"
) else if exist "%~dp0AzaniISP-App\runtime\bin\javaw.exe" (
    start "" "%~dp0AzaniISP-App\runtime\bin\javaw.exe" -jar "%~dp0AzaniISP-App\app\azani-isp-system-1.0.0.jar"
) else (
    start "" javaw -jar "%~dp0AzaniISP.jar"
)
endlocal
