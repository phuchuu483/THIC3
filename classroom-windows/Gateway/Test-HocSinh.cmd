@echo off
if /i not "%USERNAME%"=="HocSinh" exit /b 1
set "out=%~1"
if not defined out set "out=%TEMP%\LumiNetworkTest.txt"
echo HocSinh network test>"%out%"
for %%u in (http://127.0.0.1:3000/version.json https://example.com https://www.microsoft.com https://1.1.1.1) do (
 echo Testing %%u
 "%SystemRoot%\System32\curl.exe" --noproxy "*" --connect-timeout 4 --max-time 7 -sS -o NUL -w "%%{url_effective} HTTP %%{http_code} exit %%{exitcode}\n" %%u >>"%out%" 2>&1
)
echo Done>>"%out%"
type "%out%"
