$ErrorActionPreference='Stop'
$bin=(Resolve-Path "$PSScriptRoot\..\classroom-windows\bin").Path
$build=Join-Path $bin 'SetupBuild'
$hash=(Get-FileHash "$build\bundle.zip" -Algorithm SHA256).Hash
Set-Content "$build\BuildInfo.cs" ('class BuildInfo { public const string Hash="'+$hash+'"; }') -Encoding ASCII
$file=Join-Path $bin 'Lumi-Classroom-Setup-x64.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /out:$file "/resource:$build\bundle.zip,pilot.zip" /reference:System.DirectoryServices.AccountManagement.dll,System.DirectoryServices.dll,System.IO.Compression.dll,System.IO.Compression.FileSystem.dll,System.Windows.Forms.dll,System.Drawing.dll,Microsoft.CSharp.dll "$PSScriptRoot\Setup.cs" "$build\BuildInfo.cs"
if($LASTEXITCODE -ne 0){throw 'Build failed'}
$test=Start-Process -FilePath $file -ArgumentList '--verify' -WindowStyle Hidden -PassThru -Wait
if($test.ExitCode -ne 0){throw "Verify returned $($test.ExitCode)"}
Get-Item $file | Select-Object Name,Length
Get-FileHash $file | Select-Object -ExpandProperty Hash
