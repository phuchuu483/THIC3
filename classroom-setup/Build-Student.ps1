param([switch]$PublishUpdate,[switch]$FeedOnly)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$windows=(Resolve-Path "$PSScriptRoot\..\classroom-windows").Path
$bin=Join-Path $windows 'bin'
$build=Join-Path $bin ("StudentSetup-"+(Get-Date -Format yyyyMMdd-HHmmss))
New-Item -ItemType Directory -Path $build | Out-Null
$app=Join-Path $build 'publish'
$keyName='Lumi.Agent.Release.v1'
if(![Security.Cryptography.CngKey]::Exists($keyName)){
 if($FeedOnly){throw 'Missing original teacher signing key'}
 if(Test-Path "$bin\agent-release.pub"){throw 'Original signing key unavailable. Build using the original teacher Windows account.'}
 $params=[Security.Cryptography.CngKeyCreationParameters]::new()
 $params.ExportPolicy=[Security.Cryptography.CngExportPolicies]::None
 $params.KeyUsage=[Security.Cryptography.CngKeyUsages]::Signing
 $params.Parameters.Add([Security.Cryptography.CngProperty]::new('Length',[BitConverter]::GetBytes([int]3072),0))
 [Security.Cryptography.CngKey]::Create([Security.Cryptography.CngAlgorithm]::Rsa,$keyName,$params).Dispose()
}
$signer=[Security.Cryptography.RSACng]::new([Security.Cryptography.CngKey]::Open($keyName))
$pub=[BitConverter]::ToString($signer.ExportParameters($false).Modulus).Replace('-','')
if((Test-Path "$bin\agent-release.pub") -and (Get-Content "$bin\agent-release.pub") -ne $pub){throw 'Unexpected release signer'}
Set-Content "$bin\agent-release.pub" $pub -Encoding ASCII
$release=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds().ToString()
dotnet publish "$windows\Desktop\LumiDesktop.csproj" -c Release --no-restore --self-contained false -o $app -p:DebugType=None "-p:AgentRelease=$release" "-p:AgentModulus=$pub" -v:q
if($LASTEXITCODE){throw "Publish failed"}
$parts=[ordered]@{}
foreach($f in 'LumiAgent.exe','LumiAgent.dll','LumiAgent.deps.json','LumiAgent.runtimeconfig.json','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll'){$parts[$f]=Join-Path $app $f}
foreach($f in 'room.mjs','client.mjs','discovery.mjs'){$parts[$f]=Join-Path "$windows\Lan" $f}
foreach($f in 'node.exe','Node-LICENSE.txt'){$parts[$f]=Join-Path "$bin\Lumi-51" $f}
$pilot=Join-Path $env:LOCALAPPDATA 'LumiLanPilot'
$room=Get-Content -LiteralPath "$pilot\room.json" -Raw | ConvertFrom-Json
if($room.subnet -ne '192.168.1.0/24' -or $room.project -ne (Split-Path $windows -Parent)){throw 'Check classroom network and project before packaging'}
$parts['server.crt']="$pilot\room.crt"
if(Select-String -LiteralPath $parts['server.crt'] -Pattern 'PRIVATE KEY'){throw 'Not a public certificate'}
$addresses=@(Get-NetIPAddress -AddressFamily IPv4 -PrefixLength 24 | Where-Object {
 $_.InterfaceAlias -in $room.adapters -and $_.AddressState -eq 'Preferred'
} | Select-Object -ExpandProperty IPAddress)
$targets=@(($addresses + @($room.host)) | Where-Object {
 $_ -match '^192\.168\.1\.([1-9]\d{0,2})$' -and [int]$Matches[1] -lt 255
} | Select-Object -Unique -First 3)
if(!$targets.Count){throw 'No classroom server address'}
Set-Content "$build\laptop.txt" $targets -Encoding ASCII
$parts['laptop.txt']="$build\laptop.txt"
$parts['desktop.exe']="$bin\SetupBuild\desktop.exe"
$parts['webview.exe']="$bin\SetupBuild\WebView-x64.exe"
foreach($name in 'node.exe','desktop.exe','webview.exe'){
 if($FeedOnly -and $name -ne 'node.exe'){continue}
 $sig=Get-AuthenticodeSignature -LiteralPath $parts[$name]
 $vendor=if($name -eq 'node.exe'){'OpenJS Foundation'}else{'Microsoft Corporation'}
 if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch $vendor){throw "Invalid signature $name"}
}
$ico="$build\Lumi.ico"
$png=[IO.File]::ReadAllBytes((Resolve-Path "$PSScriptRoot\..\public\assets\lumi-192.png").Path)
$writer=[IO.BinaryWriter]::new([IO.File]::Create($ico))
try{
 $writer.Write([byte[]](0,0,1,0,1,0,192,192,0,0,1,0,32,0))
 $writer.Write([int]$png.Length)
 $writer.Write([int]22)
 $writer.Write($png)
}finally{$writer.Dispose()}
$parts['Lumi.ico']=$ico
if(!$FeedOnly){
$packageDirs=@($build,(New-Item -ItemType Directory -Path "$build\Lite").FullName)
foreach($outDir in $packageDirs){
$lite=$outDir -ne $build
$zip="$outDir\student.zip"
$archive=[IO.Compression.ZipFile]::Open($zip,'Create')
try{
 foreach($item in $parts.GetEnumerator()){
  if($lite -and $item.Key -eq 'webview.exe'){continue}
  $level=if($item.Key -in 'desktop.exe','webview.exe'){'NoCompression'}else{'Optimal'}
  [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$item.Value,$item.Key,$level)
 }
}finally{$archive.Dispose()}
$hash=(Get-FileHash $zip).Hash
if(!$lite){
$policy="$build\LumiAssignedAccess.exe"
$mi=Join-Path $env:WINDIR 'Microsoft.NET\assembly\GAC_MSIL\Microsoft.Management.Infrastructure\v4.0_1.0.0.0__31bf3856ad364e35\Microsoft.Management.Infrastructure.dll'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /define:POLICY_HELPER /out:$policy "/reference:$mi" /reference:System.Xml.Linq.dll "$PSScriptRoot\AssignedAccess.cs"
if($LASTEXITCODE){throw 'Assigned Access compile failed'}
$cimTest=Start-Process -FilePath $policy -ArgumentList '--verify-cim' -WindowStyle Hidden -PassThru -Wait
if($cimTest.ExitCode -ne 0){throw "Assigned Access CIM test failed: $($cimTest.ExitCode)"}
Write-Output 'CIM read fallback and failure checks passed'
}
Set-Content "$outDir\BuildInfo.cs" ('class BuildInfo { public const string Hash="'+$hash+'"; public const string Release="'+$release+'"; }') -Encoding ASCII
$setupName=if($lite){'Lumi-Agent-Student-Lite-x64.exe'}else{'Lumi-Agent-Student-Setup-x64.exe'}
$file=Join-Path $outDir $setupName
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /out:$file "/lib:$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\WPF" /reference:UIAutomationClient.dll,UIAutomationTypes.dll,WindowsBase.dll "/win32icon:$ico" "/resource:$zip,student.zip" "/resource:$policy,LumiAssignedAccess.exe" /reference:System.IO.Compression.dll,System.IO.Compression.FileSystem.dll,System.Windows.Forms.dll,System.Drawing.dll,Microsoft.CSharp.dll,System.Security.dll,System.Management.dll,System.DirectoryServices.AccountManagement.dll,System.DirectoryServices.dll,System.Xml.Linq.dll "$PSScriptRoot\StudentSetup.cs" "$PSScriptRoot\StudentCleanup.cs" "$PSScriptRoot\StudentKiosk.cs" "$PSScriptRoot\StudentStartup.cs" "$PSScriptRoot\AssignedAccess.cs" "$outDir\BuildInfo.cs"
if($LASTEXITCODE){throw 'Compile failed'}
Write-Output $file
$test=Start-Process -FilePath $file -ArgumentList '--verify' -WindowStyle Hidden -PassThru -Wait
if($test.ExitCode -ne 0){throw "Verify failed in $outDir"}
Get-Item $file | Select-Object Length
$digest=(Get-FileHash $file).Hash
Set-Content -LiteralPath "$file.sha256" -Value "$digest  $setupName" -Encoding ASCII
}
}
$feed=Join-Path $build 'updates'
New-Item -ItemType Directory -Path $feed | Out-Null
$files=[ordered]@{}
foreach($item in $parts.GetEnumerator()){
 if($item.Key -in 'desktop.exe','webview.exe'){continue}
 $digest=(Get-FileHash -LiteralPath $item.Value).Hash
 $files[$item.Key]=$digest
 Copy-Item -LiteralPath $item.Value -Destination "$feed\$digest"
}
$payload=[Text.Encoding]::UTF8.GetBytes((@{release=$release;files=$files}|ConvertTo-Json -Compress))
$signature=$signer.SignData($payload,[Security.Cryptography.HashAlgorithmName]::SHA256,[Security.Cryptography.RSASignaturePadding]::Pkcs1)
$signer.Dispose()
$manifest=@{data=[Convert]::ToBase64String($payload);signature=[Convert]::ToBase64String($signature)}|ConvertTo-Json -Compress
[IO.File]::WriteAllText("$feed\latest.json",$manifest)
$test=Start-Process -FilePath "$app\LumiAgent.exe" -ArgumentList '--verify-update',('"' + $feed + '"') -WindowStyle Hidden -PassThru -Wait
if($test.ExitCode -ne 0){throw 'Update signature or package verification failed'}
if(!$FeedOnly){
 foreach($outDir in $packageDirs){
 $installed=Get-ChildItem -LiteralPath $outDir -Directory -Filter 'verify-*' | Select-Object -First 1
 if(!$installed){throw 'Missing isolated installation'}
 $current=Get-Content -LiteralPath (Join-Path $installed.FullName 'current-install.txt')
 if($current -notmatch '^app-[A-F0-9]{12}(-[a-f0-9]{32})?$'){throw 'Invalid installation folder'}
 $target=Join-Path $installed.FullName $current
 foreach($name in $files.Keys){
  if((Get-FileHash -LiteralPath (Join-Path $target $name)).Hash -ne $files[$name]){throw "Installed file mismatch: $name"}
 }
 $test=Start-Process -FilePath (Join-Path $target 'LumiAgent.exe') -ArgumentList '--verify-update',('"' + $feed + '"') -WindowStyle Hidden -PassThru -Wait
 if($test.ExitCode -ne 0){throw 'Installed Agent failed update verification'}
 Write-Output 'Installed payload hashes and update verification passed'
 }
}
Write-Output "Verified signed release $release"
function Publish-LumiRelease([string]$live){
 [void][IO.Directory]::CreateDirectory($live)
 foreach($digest in $files.Values){
  if(!(Test-Path "$live\$digest")){Copy-Item -LiteralPath "$feed\$digest" -Destination "$live\$digest"}
  if((Get-FileHash "$live\$digest").Hash -ne $digest){throw 'Release blob mismatch'}
 }
 $pending=Join-Path $live "$release.pending"
 Copy-Item -LiteralPath "$feed\latest.json" -Destination $pending
 if(Test-Path "$live\latest.json"){[IO.File]::Replace($pending,"$live\latest.json","$live\previous-$release.json")}
 else{[IO.File]::Move($pending,"$live\latest.json")}
}
$testFeed=Join-Path $build 'test-feed'
Publish-LumiRelease $testFeed
Publish-LumiRelease $testFeed
if((Get-FileHash "$testFeed\latest.json").Hash -ne (Get-FileHash "$feed\latest.json").Hash){throw 'Update publication check failed'}
Write-Output 'Staged publication and manifest replacement OK'
if($PSVersionTable.PSVersion.Major -ge 7 -and !$FeedOnly){
 [IO.File]::WriteAllText("$bin\release-shell.txt",(Join-Path $PSHOME 'pwsh.exe'))
}
if($PublishUpdate){
 Publish-LumiRelease (Join-Path $pilot 'updates')
 Write-Output "Published LAN release $release"
}
