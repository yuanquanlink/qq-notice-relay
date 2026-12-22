$root=Join-Path $PSScriptRoot 'app'
$p=Join-Path $root 'config.json'
$c=Get-Content -LiteralPath $p -Raw | ConvertFrom-Json
$c.enabled=$false
$c | ConvertTo-Json | Set-Content -LiteralPath $p
Get-CimInstance Win32_Process | Where-Object {$_.Name -eq 'node.exe' -and $_.CommandLine -like '*QQNoticeRelay*relay.mjs*'} | ForEach-Object {Stop-Process -Id $_.ProcessId -ErrorAction SilentlyContinue}
Write-Host 'QQ 消息转发已停止，NapCat 登录保留。'
