$root=$PSScriptRoot
$node='C:\Program Files\nodejs\node.exe'
Start-Process -FilePath $node -ArgumentList ('"'+(Join-Path $root 'supervisor.mjs')+'"') -WorkingDirectory $root -WindowStyle Hidden
