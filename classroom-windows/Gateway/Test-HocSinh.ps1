param([string]$Result=(Join-Path $env:TEMP 'LumiNetworkTest.txt'))
if([Environment]::UserName -ne 'HocSinh'){throw 'Run as HocSinh'}
'Student test' | Set-Content -LiteralPath $Result
foreach($url in 'http://127.0.0.1:3000/version.json','https://example.com','https://www.microsoft.com'){
 $code=& "$env:SystemRoot\System32\curl.exe" --noproxy '*' --connect-timeout 4 --max-time 7 -s -o NUL -w '%{http_code}' $url
 Add-Content -LiteralPath $Result -Value ($url+' http='+$code+' exit='+$LASTEXITCODE)
}
try{$tcp=[System.Net.Sockets.TcpClient]::new();$tcp.ConnectAsync('1.1.1.1',443).Wait(5000) | ForEach-Object {if(!$_){throw 'Timeout'}};$outcome='connected'}catch{$outcome=$_.Exception.GetBaseException().Message}finally{$tcp.Dispose()}
Add-Content -LiteralPath $Result -Value ('Direct TCP 443 '+$outcome)
'Done' | Add-Content -LiteralPath $Result
Get-Content -LiteralPath $Result -TotalCount 8
