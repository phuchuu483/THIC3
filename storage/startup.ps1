param([switch]$Disable)
$ErrorActionPreference='Stop'
$name='Lumi-Sync-Teacher'
$root=(Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$node=(Get-Command node.exe).Source
$user=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$argsNode='storage/startup.mjs'
$job=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
if($job -and ($job.Actions.WorkingDirectory -ne $root -or $job.Actions.Arguments -ne $argsNode)){throw 'Task name conflict'}
if($Disable){Disable-ScheduledTask -TaskName $name | Out-Null;return}
$action=New-ScheduledTaskAction -Execute $node -Argument $argsNode -WorkingDirectory $root
$principal=New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero)
$trigger=New-ScheduledTaskTrigger -AtLogOn -User $user
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Description 'Lumi local server and sync when enabled in .env.sync' -Force | Select-Object TaskName,State
