# Laptop only. One reserved student IPv4 address per line. Preview unless -Apply.
param([Parameter(Mandatory=$true)][string]$List,[switch]$Apply)
$ErrorActionPreference='Stop'
$file=Join-Path $env:LOCALAPPDATA 'LumiLanPilot\room.json'
$room=Get-Content -Raw -LiteralPath $file | ConvertFrom-Json
$ips=@(Get-Content -LiteralPath $List | ForEach-Object {$_.Trim()} | Where-Object {$_} | Sort-Object -Unique)
if(!$ips.Count -or $room.host -ne '192.168.1.164'){throw 'Check room.json and laptop IP.'}
foreach($ip in $ips){
 if($ip -notmatch '^192\.168\.1\.[1-9][0-9]{0,2}$' -or [int]$ip.Split('.')[3] -gt 254 -or $ip -eq $room.host){throw "Invalid student IP: $ip"}
}
$new=@($ips | Where-Object {$_ -notin $room.clients})
if(!$new.Count){Write-Output 'Already configured.';return}
$room.clients=@($room.clients)+$new
if($room.clients.Count -gt 60){throw 'Room exceeds 60 clients.'}
Write-Output ("New student addresses: "+($new -join ', '))
if(!$Apply){Write-Output 'Preview only. Verify addresses before running again with -Apply.';return}
if(!(Get-NetIPAddress -IPAddress $room.host -AddressFamily IPv4)){throw 'Laptop IP changed.'}
$id='LumiRoom-'+[guid]::NewGuid().ToString()
$temp="$file.$id.tmp"
[IO.File]::WriteAllText($temp,($room | ConvertTo-Json -Depth 8))
New-NetFirewallRule -Name $id -DisplayName "Lumi LAN TLS $id" -Action Allow -Direction Inbound -Protocol TCP -LocalPort 3443 -LocalAddress $room.host -RemoteAddress $new | Out-Null
try{[IO.File]::Replace($temp,$file,"$file.$id.bak")}
catch{Remove-NetFirewallRule -Name $id;throw}
Write-Output 'Restart chay-local.cmd once before opening the classroom.'
