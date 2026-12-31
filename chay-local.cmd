@echo off
setlocal
if exist "%~dp0data\lumi-school-local.sqlite" (
  set "HOST=127.0.0.1"
  set "PORT=3000"
  set "LUMI_LOCAL_LOOKUP=1"
  set "STUDY_DB=%~dp0data\lumi-school-local.sqlite"
)
set "STUDY_NODE="
for /f "delims=" %%I in ('where.exe node.exe 2^>nul') do call :checkNode "%%I"
call :checkNode "%ProgramFiles%\nodejs\node.exe"
rem Known runtime on this machine, also works when WindowsApps cannot be listed.
call :checkNode "%ProgramFiles%\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1123-915-0_26.1123.915.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe"
if not defined STUDY_NODE for /d %%I in ("%ProgramFiles%\WindowsApps\OpenAI.CodexPrimaryRuntime*") do call :checkNode "%%I\dependencies\node\bin\node.exe"
if not defined STUDY_NODE (
  echo Node.js 24.2 or later was not found. Install Node.js or reopen Codex and try again.
  exit /b 1
)
if /i "%~1"=="--version" (
  "%STUDY_NODE%" --version
  exit /b
)
"%STUDY_NODE%" "%~dp0repair-entry.mjs"
if errorlevel 1 exit /b 1
"%STUDY_NODE%" "%~dp0check-local-port.mjs"
if "%ERRORLEVEL%"=="10" exit /b 0
if not "%ERRORLEVEL%"=="0" exit /b 1
"%STUDY_NODE%" --watch "%~dp0local-server.mjs"
exit /b

:checkNode
if defined STUDY_NODE exit /b 0
if not exist "%~1" exit /b 0
"%~1" -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>24||major===24&&minor>=2?0:1)" >nul 2>&1
if not errorlevel 1 set "STUDY_NODE=%~1"
exit /b 0
