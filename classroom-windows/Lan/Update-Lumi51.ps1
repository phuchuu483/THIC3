$ErrorActionPreference='Stop'
$rule=Get-NetFirewallRule -DisplayName 'Lumi LAN TLS - 192.168.1.51'
if(@($rule).Count -ne 1){throw 'Expected one Lumi rule'}
$filter=$rule | Get-NetFirewallAddressFilter
$port=$rule | Get-NetFirewallPortFilter
if($rule.Direction -ne 'Inbound' -or $rule.Action -ne 'Allow' -or
   ($filter.LocalAddress -join ',') -ne '192.168.1.163' -or
   ($filter.RemoteAddress -join ',') -ne '192.168.1.51' -or
   ($port.LocalPort -join ',') -ne '3443' -or $port.Protocol -ne 'TCP'){throw 'Unexpected rule'}
if(!(Get-NetIPAddress -IPAddress 192.168.1.164 -AddressFamily IPv4)){throw 'IP changed'}
$filter | Set-NetFirewallAddressFilter -LocalAddress '192.168.1.164'
