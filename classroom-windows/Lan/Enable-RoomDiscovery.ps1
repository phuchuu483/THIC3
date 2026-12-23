# Run on the classroom laptop only. Default scope is the current IP list.
[CmdletBinding()]
param([ValidateSet('Listed','Classroom')][string]$Scope='Listed',[switch]$Apply)
$ErrorActionPreference='Stop'
$file=Join-Path $env:LOCALAPPDATA 'LumiLanPilot\room.json'
$room=Get-Content -LiteralPath $file -Raw | ConvertFrom-Json
$addr=@(Get-NetIPAddress -AddressFamily IPv4 -IPAddress $room.host | Where-Object {$_.PrefixLength -eq 24})
if($addr.Count -ne 1 -or $room.host -notlike '192.168.1.*'){throw 'Check laptop Wi-Fi IPv4 address in room.json.'}
$adapter=$addr[0].InterfaceAlias
$remote=@($room.clients)
if(!$remote.Count){throw 'Missing IP list.'}
foreach($ip in $remote){if($ip -notmatch '^192\.168\.1\.[1-9][0-9]{0,2}$' -or [int]$ip.Split('.')[3] -gt 254){throw 'Invalid address.'}}
if($Scope -eq 'Classroom'){$remote=@('192.168.1.0/24')}
$room | Add-Member -MemberType NoteProperty -Name adapter -Value $adapter -Force
$room | Add-Member -MemberType NoteProperty -Name subnet -Value $(if($Scope -eq 'Classroom'){'192.168.1.0/24'}else{''}) -Force
$node=(Get-Command node.exe).Source
Write-Output "$adapter TCP 3443 UDP 3444 for $remote"
if(!$Apply){Write-Output 'Preview only. Use -Apply in elevated PowerShell to enable.';return}
$id='LumiDiscovery-'+[guid]::NewGuid().ToString()
$created=@()
$temp="$file.$id.tmp"
[IO.File]::WriteAllText($temp,($room | ConvertTo-Json -Depth 8))
try{
 foreach($type in 'UDP','TCP'){
  $port=if($type -eq 'UDP'){3444}else{3443}
  $created+=New-NetFirewallRule -Name "$id-$type" -DisplayName "Lumi LAN discovery $type $port" -Program $node -InterfaceAlias $adapter -Direction Inbound -Action Allow -Protocol $type -LocalPort $port -RemoteAddress $remote
 }
 [IO.File]::Replace($temp,$file,"$file.$id.bak")
}catch{if($created.Count){$created | Remove-NetFirewallRule};throw}
Write-Output "Saved. Lumi reloads room.json automatically. Backup: $file.$id.bak"
