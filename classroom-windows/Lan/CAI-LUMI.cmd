@echo off
setlocal
cd /d "%~dp0"
echo LUMI HOC SINH - Windows x64
echo Tu mo khi dang nhap HocSinh. Che do 2 tu mo Gateway khi dang nhap GiaoVien.
echo 1. May co ket noi LAN va Internet truc tiep
echo 2. May dung Gateway giao vien ^(HocSinh bi chan mang^)
choice /c 12 /n /m "Chon che do 1 hoac 2: "
if "%errorlevel%"=="1" (set "LUMI_MODE=Direct") else if "%errorlevel%"=="2" (set "LUMI_MODE=Gateway") else exit /b 1
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0Install-Room.ps1" -Mode %LUMI_MODE%
if errorlevel 1 echo Cai dat chua thanh cong. Kiem tra quyen quan tri va bo cai.
pause
