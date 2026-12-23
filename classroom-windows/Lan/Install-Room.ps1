param([Parameter(Mandatory=$true)][ValidateSet('Direct','Gateway')][string]$Mode)
$ErrorActionPreference='Stop'
if(!([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)){
 $process=Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList "-NoProfile -ExecutionPolicy RemoteSigned -File `"$PSCommandPath`" -Mode $Mode" -Wait -PassThru
 exit $process.ExitCode
}
$folder=Join-Path $env:ProgramFiles 'Lumi Student LAN'
$files=@('LumiAgent.exe','LumiAgent.dll','LumiAgent.deps.json','LumiAgent.runtimeconfig.json','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','node.exe','Node-LICENSE.txt','client.mjs','room.mjs','laptop.txt','server.crt')
$files+='discovery.mjs'
foreach($item in $files){
 if(!(Test-Path -LiteralPath (Join-Path $PSScriptRoot $item) -PathType Leaf)){throw "Missing $item"}
}
if((Get-AuthenticodeSignature -LiteralPath (Join-Path $PSScriptRoot 'node.exe')).Status -ne 'Valid'){throw 'Invalid Node signature'}
function Test-LumiWebView {
 return [bool](Get-ItemProperty 'HKLM:\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\*' -ErrorAction SilentlyContinue | Where-Object { $_.name -like '*WebView2*' -and $_.pv -and $_.pv -ne '0.0.0.0' })
}
foreach($name in 'desktop.exe','WebView-x64.exe'){
 if($name -eq 'desktop.exe' -and (Test-Path "$env:ProgramFiles\dotnet\shared\Microsoft.WindowsDesktop.App\8.*")){continue}
 if($name -eq 'WebView-x64.exe' -and (Test-LumiWebView)){continue}
 $exe=Join-Path $PSScriptRoot $name
 if(!(Test-Path -LiteralPath $exe)){continue}
 $sig=Get-AuthenticodeSignature -LiteralPath $exe
 if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'Microsoft Corporation'){throw "Invalid signature: $name"}
 $arguments=if($name -eq 'desktop.exe'){'/install /quiet /norestart'}else{'/silent /install'}
 $process=Start-Process -FilePath $exe -ArgumentList $arguments -Wait -PassThru -WindowStyle Hidden
 if($process.ExitCode -notin @(0,3010,1638)){throw "Runtime setup: $name $($process.ExitCode)"}
}
if(!(Test-Path "$env:ProgramFiles\dotnet\shared\Microsoft.WindowsDesktop.App\8.*")){throw 'Install .NET 8 Desktop Runtime x64.'}
if(!(Test-LumiWebView)){throw 'Install Microsoft Edge WebView2 Runtime x64 for all users.'}
New-Item -ItemType Directory -Path $folder -Force | Out-Null
foreach($item in $files){Copy-Item -LiteralPath (Join-Path $PSScriptRoot $item) -Destination $folder -Force}
$shell=New-Object -ComObject WScript.Shell
function New-LumiRoomShortcut([string]$Directory,[string]$Name,[string]$Arguments){
 $link=$shell.CreateShortcut((Join-Path $Directory "$Name.lnk"))
 $link.TargetPath=Join-Path $folder 'LumiAgent.exe'
 $link.WorkingDirectory=$folder
 $link.Arguments=$Arguments
 $link.Save()
}
$flag=if($Mode -eq 'Gateway'){'--room-student'}else{'--room'}
New-LumiRoomShortcut ([Environment]::GetFolderPath('CommonDesktopDirectory')) 'Lumi Hoc sinh' $flag
$startup=[Environment]::GetFolderPath('CommonStartup')
New-LumiRoomShortcut $startup 'Lumi Hoc sinh LAN' "$flag --login"
if($Mode -eq 'Gateway'){
 New-LumiRoomShortcut ([Environment]::GetFolderPath('CommonPrograms')) 'Lumi Gateway LAN - Giao vien' '--room-host'
 New-LumiRoomShortcut $startup 'Lumi Gateway LAN' '--room-host --login'
}else{
 $old=Join-Path $startup 'Lumi Gateway LAN.lnk'
 if((Test-Path -LiteralPath $old) -and $shell.CreateShortcut($old).TargetPath -eq (Join-Path $folder 'LumiAgent.exe')){Remove-Item -LiteralPath $old}
}
Write-Output 'Da tao bieu tuong Lumi Hoc sinh tren Desktop.'
