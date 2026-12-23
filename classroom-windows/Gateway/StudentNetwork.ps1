# Run from a separate IT account, on a dedicated pilot PC. Default is read-only.
[CmdletBinding(SupportsShouldProcess=$true,ConfirmImpact='High')]
param(
 [Parameter(Mandatory=$true)][ValidatePattern('^[^*?\[\]\\/]{1,20}$')][string]$Student,
 [ValidateSet('Check','Pilot','Restore')][string]$Mode='Check',
 [ValidateRange(1,60)][int]$Minutes=10
)
$ErrorActionPreference='Stop'
$user=Get-LocalUser -Name $Student
$sid=$user.SID.Value
if ($sid -notmatch '^S-1-5-21-\d+-\d+-\d+-\d+$') {throw 'A local student account is required.'}
$name="Lumi-Pilot-$sid"
$group='Lumi classroom pilot'
function Get-PilotRule {
 Get-NetFirewallRule -PolicyStore PersistentStore -Group $group -ErrorAction SilentlyContinue | Where-Object Name -eq $name
}
function Undo-PilotRule {
 $owned=Get-PilotRule
 if ($owned) {
  Remove-NetFirewallRule -InputObject $owned -Confirm:$false
  if (Get-PilotRule) {throw 'Rule still present. Remove the named Lumi rule in wf.msc.'}
 }
 Write-Output "Restored: $name"
}
if ($Mode -eq 'Restore') {
 if ($PSCmdlet.ShouldProcess($name,'Remove only this Lumi rule')) {Undo-PilotRule}
 return
}
if (-not $user.Enabled -or $user.PrincipalSource -ne 'Local') {throw 'Choose an enabled local account.'}
if ($sid -eq [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) {throw 'Use a different account for IT.'}
$admins=Get-LocalGroupMember -SID 'S-1-5-32-544'
if ($admins.SID.Value -contains $sid -or $sid -match '-(500|501|503|504)$') {throw 'Never target administrator or built-in accounts.'}
if (Get-PilotRule) {throw "Already active. Use -Mode Restore for $Student."}
$profiles=@(Get-NetFirewallProfile -PolicyStore ActiveStore)
if ($profiles.Count -ne 3 -or @($profiles | Where-Object { $_.Enabled -ne 'True' -or $_.AllowLocalFirewallRules -eq 'False' }).Count) {throw 'Firewall disabled or local policies disallowed. Consult IT.'}
$listener=Get-NetTCPConnection -State Listen -LocalPort 18765 -LocalAddress 127.0.0.1 -ErrorAction SilentlyContinue
if (!$listener -or (Get-Process -Id $listener.OwningProcess).ProcessName -ne 'LumiGateway') {throw 'Start LumiGateway under the IT account first.'}
Write-Output "Pilot for $Student only, $Minutes min. Blocks direct outbound IPv4 and IPv6, including LAN. Loopback excluded."
Write-Output "Recovery: .\StudentNetwork.ps1 -Student '$Student' -Mode Restore"
if ($Mode -eq 'Check') {return}
$principal=[Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (!$principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {throw 'Use an elevated IT session.'}
if (!$PSCmdlet.ShouldProcess($name,"Block direct outbound traffic for $Minutes minutes")) {return}
$rule=@{
 Name=$name;DisplayName="Lumi temporary student network - $Student";Group=$group
 Direction='Outbound';Action='Block';Profile='Any';Enabled='True'
 LocalUser="D:(A;;CC;;;$sid)"
 RemoteAddress=@('0.0.0.1-126.255.255.255','128.0.0.0-255.255.255.254','::2-ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')
 PolicyStore='PersistentStore'
}
try {
 New-NetFirewallRule @rule -Confirm:$false | Out-Null
 $effective=Get-NetFirewallRule -Name $name -PolicyStore ActiveStore
 $filter=$effective | Get-NetFirewallSecurityFilter
 if ($effective.Enabled -ne 'True' -or $effective.Action -ne 'Block' -or $filter.LocalUser -notlike "*$sid)*") {throw 'Student scope not confirmed. Rolling back.'}
 Write-Output "Rule active. Switch user without logging off IT. Ctrl+C here to end early. Do not close this window."
 $until=[DateTime]::UtcNow.AddMinutes($Minutes)
 while([DateTime]::UtcNow -lt $until) {
  Start-Sleep -Seconds 2
  $live=Get-NetTCPConnection -State Listen -LocalPort 18765 -LocalAddress 127.0.0.1 -ErrorAction SilentlyContinue
  if (!$live -or $live.OwningProcess -ne $listener.OwningProcess -or !(Get-PilotRule)) { break }
 }
} finally {Undo-PilotRule}
