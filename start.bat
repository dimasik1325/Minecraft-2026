@echo off
setlocal
cd /d "%~dp0"
set "SERVE_DIR=."
if exist "dist\index.html" set "SERVE_DIR=dist"
echo.
echo NEXUS 2030: http://localhost:8080
echo Press Ctrl+C to stop the server.
echo.
timeout /t 1 /nobreak >nul
start "" http://localhost:8080
where py >nul 2>nul
if %errorlevel%==0 (
  py -m http.server 8080 --bind 0.0.0.0 --directory "%SERVE_DIR%"
) else (
  python -m http.server 8080 --bind 0.0.0.0 --directory "%SERVE_DIR%"
)
if %errorlevel% neq 0 (
  echo Python was not found. Just open index.html in your browser.
)
pause
