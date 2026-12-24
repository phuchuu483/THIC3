param([switch]$IncludeDatabase,[switch]$Disable)
$ErrorActionPreference='Stop'
$name='Lumi-Storage-Daily'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$node=(Get-Command node.exe).Source
$account=[Security.Principal.WindowsIdentity]::GetCurrent()
$work=Join-Path $env:LOCALAPPDATA 'LumiBackup'
$cfg=Join-Path $root '.env.storage'
$job=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
if($job -and ($job.Actions.WorkingDirectory -ne $root -or $job.Actions.Arguments -ne '--env-file=.env.storage storage/daily.mjs daily')){throw 'Task name conflict'}
if($Disable){Disable-ScheduledTask -TaskName $name | Out-Null;return}
if(!(Test-Path -LiteralPath $cfg)){throw 'Missing .env.storage'}
if(!(Test-Path -LiteralPath $work)){New-Item -ItemType Directory -Path $work | Out-Null}
if((Get-Item -LiteralPath $work).Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Invalid local folder'}
$acl=New-Object Security.AccessControl.DirectorySecurity
$acl.SetAccessRuleProtection($true,$false)
$acl.SetOwner($account.User)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($account.User,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
Set-Acl -LiteralPath $work -AclObject $acl
Push-Location $root
try{
 $flag='0'
 if($IncludeDatabase){
  $key=Join-Path $work 'recovery.key'
  if(!(Test-Path -LiteralPath $key)){
   if(Test-Path -LiteralPath (Join-Path $work 'history.jsonl')){
    if(Select-String -LiteralPath (Join-Path $work 'history.jsonl') -SimpleMatch '"database":"verified"' -Quiet){throw 'Restore original recovery key first'}
   }
   & $node storage/daily.mjs init
   if($LASTEXITCODE -ne 0){throw 'Key creation failed'}
  }
  if((Get-Item -LiteralPath $key).Length -ne 32){throw 'Invalid key'}
  $flag='1'
 }
 $content=[IO.File]::ReadAllText($cfg)
 if($content -match '(?m)^LUMI_DB_BACKUP='){$content=$content -replace '(?m)^LUMI_DB_BACKUP=.*$',"LUMI_DB_BACKUP=$flag"}
 else{$content+="`r`nLUMI_DB_BACKUP=$flag`r`n"}
 [IO.File]::WriteAllText($cfg,$content)
 $action=New-ScheduledTaskAction -Execute $node -Argument '--env-file=.env.storage storage/daily.mjs daily' -WorkingDirectory $root
 $principal=New-ScheduledTaskPrincipal -UserId $account.Name -LogonType Interactive -RunLevel Limited
 $settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 1)
 $trigger=New-ScheduledTaskTrigger -Daily -At '17:00'
 Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Lumi daily storage checks and Drive copy' -Force | Select-Object TaskName,State
 Get-ScheduledTaskInfo -TaskName $name | Select-Object NextRunTime
}finally{Pop-Location}
