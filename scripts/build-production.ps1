$ErrorActionPreference = 'Stop'

$workspaceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$nodePath = (Get-Command node -ErrorAction Stop).Source
$typeScriptCli = Join-Path $workspaceRoot 'node_modules\typescript\bin\tsc'

Push-Location $workspaceRoot
try {
  & $nodePath (Join-Path $workspaceRoot 'scripts\clean-build.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'Build cleanup failed.' }
  & $nodePath $typeScriptCli -p (Join-Path $workspaceRoot 'shared\tsconfig.json')
  if ($LASTEXITCODE -ne 0) { throw 'Shared package build failed.' }
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $workspaceRoot 'scripts\build-client.ps1')
  if ($LASTEXITCODE -ne 0) { throw 'Client package build failed.' }
  & $nodePath $typeScriptCli -p (Join-Path $workspaceRoot 'server\tsconfig.json')
  if ($LASTEXITCODE -ne 0) { throw 'Server package build failed.' }
} finally {
  Pop-Location
}
