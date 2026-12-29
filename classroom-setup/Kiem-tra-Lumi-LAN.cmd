@echo off
setlocal
set "NODE_OPTIONS="
set "NODE_PATH="
set "found="
echo Kiem tra Lumi Agent tren may hoc sinh - TCP 3443
for /d %%D in ("%LOCALAPPDATA%\Programs\LumiStudent\app-*" "%LOCALAPPDATA%\Programs\LumiStudent\stage-*") do (
  if exist "%%~fD\LumiAgent.exe" if exist "%%~fD\node.exe" if exist "%%~fD\server.crt" if exist "%%~fD\laptop.txt" (
    set "found=1"
    echo %%~nxD
    call :check "%%~fD"
  )
)
if not defined found echo Khong tim thay Lumi Agent. Hay chay bang tai khoan da cai Lumi.
echo Neu bao OK, hay mo lai Lumi Agent tu Desktop. Neu loi, gui anh cua so nay.
pause
exit /b

:check
pushd "%~1" || exit /b 1
node.exe -e "const fs=require('node:fs'),ip='192.168.1.164',file='laptop.txt',old=fs.readFileSync(file,'utf8').trim();const req=require('node:https').get({hostname:ip,port:3443,servername:'lumi-classroom.local',ca:fs.readFileSync('server.crt'),minVersion:'TLSv1.2',headers:{host:'127.0.0.1:3000'},path:'/version.json'},r=>{r.resume();if(r.statusCode!==200)return console.log('LOI HTTP',r.statusCode);console.log('OK TCP + TLS',ip);if(old==='127.0.0.1'){fs.writeFileSync(file,ip);console.log('Da sua IP du phong.')}else console.log('IP da cau hinh:',old)});req.setTimeout(6000,()=>req.destroy(new Error('TIMEOUT')));req.on('error',e=>console.log('LOI',ip,e.code||e.message))"
popd
exit /b
