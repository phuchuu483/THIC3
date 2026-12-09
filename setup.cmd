@echo off
setlocal
pushd "%~dp0" || exit /b 1
call :checknode
if errorlevel 1 (
  where.exe winget.exe >nul 2>&1 || goto :neednode
  winget.exe install --id OpenJS.NodeJS.LTS --exact --source winget --accept-source-agreements --accept-package-agreements
  set "PATH=%ProgramFiles%\nodejs;%PATH%"
)
call :checknode || goto :neednode
where.exe npm.cmd >nul 2>&1 || goto :neednode
call npm.cmd ci --no-audit --no-fund || exit /b 1
call npm.cmd run check || exit /b 1
call npm.cmd run build || exit /b 1
echo Learning 1.0 ready. Run chay-local.cmd and open http://127.0.0.1:3000
popd
exit /b 0

:checknode
node.exe -e "const [m,n]=process.versions.node.split('.').map(Number);process.exit(m>24||(m===24&&n>=2)?0:1)" >nul 2>&1
exit /b %errorlevel%

:neednode
echo Install Node.js LTS 24.2 or later with npm from https://nodejs.org/, reopen this window and run setup.cmd again.
exit /b 1
