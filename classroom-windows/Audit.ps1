# Read-only inventory. No identifiers, credentials or browsing history are collected.
Write-Output 'Lumi Pilot - local readiness check (read only)'
$admin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
Write-Output "Elevated session: $admin"
Write-Output "Edge installed: $( (Test-Path "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe") -or (Test-Path "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe") )"
if (Get-Command dotnet -ErrorAction SilentlyContinue) {
  dotnet --list-runtimes | Select-String '^Microsoft.NETCore.App 8\.'
} else { Write-Output '.NET 8 not found on PATH' }
foreach ($root in 'HKLM:', 'HKCU:') {
  $edge = Get-ItemProperty -LiteralPath "$root\Software\Policies\Microsoft\Edge" -ErrorAction SilentlyContinue
  if ($edge.ProxySettings -or $edge.ProxyMode -or $edge.ProxyServer) {
    Write-Warning "Existing Edge proxy policy under $root - command line proxy may be ignored."
  }
}
try {
  Get-NetFirewallProfile -PolicyStore ActiveStore -ErrorAction Stop | Select-Object Name,Enabled,DefaultOutboundAction
  $rules=Get-NetFirewallRule -PolicyStore ActiveStore -Enabled True -Direction Outbound -Action Allow -ErrorAction Stop
  Write-Output "Enabled outbound allow rules: $(@($rules).Count)"
} catch {Write-Warning 'Could not read effective firewall settings.'}
Write-Output 'A browser proxy alone does not restrict other apps. No settings changed.'
