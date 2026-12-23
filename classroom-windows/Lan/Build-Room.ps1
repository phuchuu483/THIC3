$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$bin=Join-Path $PSScriptRoot '..\bin'
$parts=[ordered]@{}
foreach($name in 'LumiAgent.exe','LumiAgent.dll','LumiAgent.deps.json','LumiAgent.runtimeconfig.json','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','laptop.txt','server.crt'){
 $parts[$name]=Join-Path $bin "Room60\$name"
}
foreach($name in 'node.exe','Node-LICENSE.txt'){$parts[$name]=Join-Path $bin "Lumi-51\$name"}
foreach($name in 'client.mjs','room.mjs','discovery.mjs','Install-Room.ps1','CAI-LUMI.cmd','PHONG-60.txt'){$parts[$name]=Join-Path $PSScriptRoot $name}
if(Select-String -LiteralPath $parts['server.crt'] -Pattern 'PRIVATE KEY'){throw 'Invalid public certificate'}
foreach($suffix in '-Lite',''){
 if(!$suffix){foreach($name in 'desktop.exe','WebView-x64.exe'){$parts[$name]=Join-Path $bin "SetupBuild\$name"}}
 $file=Join-Path $bin "Lumi-HocSinh-60-Auto$suffix.zip"
 $archive=[IO.Compression.ZipFile]::Open($file,'Create')
 try{
  foreach($item in $parts.GetEnumerator()){
   $level=if($item.Value -like '*SetupBuild*'){'NoCompression'}else{'Fastest'}
   [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$item.Value,$item.Key,$level)
  }
 }finally{$archive.Dispose()}
 $archive=[IO.Compression.ZipFile]::OpenRead($file)
 try{
  foreach($item in $parts.GetEnumerator()){
   $stream=$archive.GetEntry($item.Key).Open()
   try{if((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $item.Value).Hash){throw $item.Key}}finally{$stream.Dispose()}
  }
  Write-Output "$file verified $($archive.Entries.Count) files"
 }finally{$archive.Dispose()}
}
