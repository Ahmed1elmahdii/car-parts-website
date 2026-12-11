@echo off
setlocal
cd /d "%~dp0"

set "PYTHON="
where py >nul 2>nul
if not errorlevel 1 set "PYTHON=py -3"
if not defined PYTHON (
    where python >nul 2>nul
    if not errorlevel 1 set "PYTHON=python"
)

if not defined PYTHON (
    echo Python 3 is required to run the full local catalogue.
    echo Install Python 3, then double-click this file again.
    pause
    exit /b 1
)

%PYTHON% -c "import http.server, webbrowser; server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), http.server.SimpleHTTPRequestHandler); url = 'http://127.0.0.1:{}/'.format(server.server_address[1]); print('PartPilot is running at ' + url + '. Close this window to stop it.', flush=True); webbrowser.open(url); server.serve_forever()"
if errorlevel 1 (
    echo PartPilot could not start. Check that Python 3 is installed correctly.
    pause
    exit /b 1
)
