@echo off
setlocal
cd /d "%~dp0"
set "SERVE_DIR=."
set "ENTRY_FILE=index.html"
if exist "dist\index.html" (
  set "SERVE_DIR=dist"
  set "ENTRY_FILE=dist\index.html"
)
echo.
echo NEXUS 2030 // CRYO AWAKENING 2030.13
echo Local server: http://localhost:8080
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
  echo Python was not found or the server could not start.
  echo Open %ENTRY_FILE% in your browser instead.
)
pause
