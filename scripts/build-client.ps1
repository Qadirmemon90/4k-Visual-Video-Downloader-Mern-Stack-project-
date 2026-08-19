$ErrorActionPreference = 'Stop'

$workspaceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$clientRoot = Join-Path $workspaceRoot 'client'
$nodePath = (Get-Command node -ErrorAction Stop).Source
$typeScriptCli = Join-Path $workspaceRoot 'node_modules\typescript\bin\tsc'
$viteCli = Join-Path $workspaceRoot 'node_modules\vite\bin\vite.js'

& $nodePath $typeScriptCli -b (Join-Path $clientRoot 'tsconfig.json')
if ($LASTEXITCODE -ne 0) { throw 'Client TypeScript build failed.' }

$viteProcess = Start-Process -FilePath $nodePath -ArgumentList @("`"$viteCli`"", 'build') -WorkingDirectory $clientRoot -Wait -PassThru -WindowStyle Hidden
if ($viteProcess.ExitCode -ne 0) { throw "Vite production build failed with exit code $($viteProcess.ExitCode)." }
