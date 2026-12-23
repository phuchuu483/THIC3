$ErrorActionPreference='Stop'
$bin=Join-Path $PSScriptRoot '..\classroom-windows\bin'
$build=Join-Path $bin 'SetupBuild'
$node=Join-Path $env:ProgramFiles 'nodejs\node.exe'
$web=Join-Path $build 'WebView-x64.exe'
$desktop=Join-Path $build 'desktop.exe'
foreach($f in @($node,$web,$desktop)){
 $sig=Get-AuthenticodeSignature -LiteralPath $f
 $expected=if($f -eq $node){'OpenJS Foundation'}else{'Microsoft Corporation'}
 if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch $expected){throw "Invalid signature: $f"}
}
if((Get-Item $web).VersionInfo.ProductName -notmatch 'WebView|Edge'){throw 'Invalid WebView2 package'}
if((Get-Item $web).Length -lt 50MB){throw 'Standalone installer required'}
if((& $node -v) -ne 'v26.14.0'){throw 'Update bundled Node license before changing versions'}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=Join-Path $build 'bundle.zip'
if(Test-Path $zip){throw 'Choose a clean output path'}
$z=[IO.Compression.ZipFile]::Open($zip,[IO.Compression.ZipArchiveMode]::Create)
function Add-PilotFile([string]$Source,[string]$Name,[bool]$Store=$false){
 $level=if($Store){[IO.Compression.CompressionLevel]::NoCompression}else{[IO.Compression.CompressionLevel]::Fastest}
 [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($z,$Source,$Name,$level)
}
try{
 foreach($folder in 'Classroom-Pilot-x64','Lumi-Test-Server'){
  $root=(Resolve-Path (Join-Path $bin $folder)).Path
  foreach($item in Get-ChildItem -LiteralPath $root -File -Recurse -Force){
   $rel=$item.FullName.Substring($root.Length+1).Replace('\','/')
   if($rel -match '(^|/)\.|\.sqlite|\.log$|\.dat$|\.pem$|\.key$'){throw "Unexpected file: $rel"}
   if($rel -match '\.pdb$|\.xml$|Start-Server.cmd$'){continue}
   if($folder -eq 'Lumi-Test-Server'){$rel='Teacher/Server/'+$rel}
   elseif($rel -like 'Gateway/*' -or $rel -eq 'StudentNetwork.ps1'){$rel='Teacher/'+$rel}
   Add-PilotFile $item.FullName $rel
  }
 }
 Add-PilotFile $node 'Teacher/Server/node.exe'
 Add-PilotFile "$build\Node-LICENSE.txt" 'Teacher/Server/Node-LICENSE.txt'
 Add-PilotFile "$PSScriptRoot\Start-Server.cmd" 'Teacher/Server/Start-Server.cmd'
 Add-PilotFile "$PSScriptRoot\Guide.txt" 'Guide.txt'
 Add-PilotFile $desktop 'Prerequisites/desktop.exe' $true
 Add-PilotFile $web 'Prerequisites/webview.exe' $true
}finally{$z.Dispose()}
