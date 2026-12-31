@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0data\lumi-school-local.sqlite" (
  echo Missing local student database.
  exit /b 1
)
call "%~dp0chay-local.cmd"
