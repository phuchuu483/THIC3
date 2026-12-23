# Isolated unit tests using simulated firewall and identity providers only.
$ErrorActionPreference='Stop'
$source=Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'StudentNetwork.ps1')
$source=$source.Replace('[Security.Principal.WindowsIdentity]::GetCurrent().User.Value',"'IT'").Replace('$principal=[Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()', '$principal=$null').Replace('$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)','$true')
$pilot=[scriptblock]::Create($source)
$script:fakeSid='S-1-5-21-1-2-3-1105'
$script:active=$null
$script:events=@()
$script:badScope=$false
function Get-LocalUser { [pscustomobject]@{Enabled=$true;PrincipalSource='Local';SID=@{Value=$script:fakeSid}} }
function Get-LocalGroupMember { [pscustomobject]@{SID=@{Value='S-1-5-21-1-2-3-500'}} }
function Get-NetFirewallProfile { 1..3 | ForEach-Object { [pscustomobject]@{Enabled='True';AllowLocalFirewallRules='True'} } }
function Get-NetTCPConnection { [pscustomobject]@{OwningProcess=321} }
function Get-Process { [pscustomobject]@{ProcessName='LumiGateway'} }
function Get-NetFirewallRule { if ($script:active) {$script:active} }
function New-NetFirewallRule {
 param($Name,$LocalUser,$RemoteAddress,$Action,$Direction,$Enabled)
 if ($LocalUser -ne "D:(A;;CC;;;$script:fakeSid)" -or $Action -ne 'Block' -or $Direction -ne 'Outbound' -or $RemoteAddress.Count -ne 3) {throw 'Unexpected scope'}
 $script:active=[pscustomobject]@{Name=$Name;Enabled=$Enabled;Action=$Action;LocalUser=$LocalUser}
 $script:events+='add'
}
function Get-NetFirewallSecurityFilter { process {if ($script:badScope) {@{LocalUser='Any'}} else {$_}} }
function Remove-NetFirewallRule {param($InputObject)
 if($InputObject.Name -ne "Lumi-Pilot-$script:fakeSid"){throw 'Unexpected removal'}
 $script:active=$null;$script:events+='remove'
}
function Start-Sleep {throw 'Mock interruption'}
& $pilot -Student Pilot -Mode Check
& $pilot -Student Pilot -Mode Pilot -WhatIf
if($script:events.Count){throw 'Dry run mutated rules'}
foreach($bad in @($false,$true)){
 $script:badScope=$bad
 try {& $pilot -Student Pilot -Mode Pilot -Confirm:$false;throw 'No exception'}
 catch {if($_.Exception.Message -notmatch 'Mock interruption|Student scope not confirmed'){throw}}
 if($script:active){throw 'Rollback failed'}
}
$script:active=[pscustomobject]@{Name="Lumi-Pilot-$script:fakeSid"}
& $pilot -Student Pilot -Mode Restore -Confirm:$false
if(($script:events -join ',') -ne 'add,remove,add,remove,remove'){throw 'Unexpected event sequence'}
$script:fakeSid='S-1-5-21-1-2-3-500'
try {& $pilot -Student Pilot -Mode Check;throw 'Administrator accepted'}catch{if($_.Exception.Message -notmatch 'Never target'){throw}}
Write-Output 'PASS: dry run, scope, interruption, rollback, restore and admin exclusion.'
