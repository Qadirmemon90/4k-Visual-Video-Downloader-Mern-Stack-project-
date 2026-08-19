$ErrorActionPreference = 'Stop'

$workspaceRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$releaseRoot = [IO.Path]::GetFullPath((Join-Path $workspaceRoot 'release'))
$appRoot = [IO.Path]::GetFullPath((Join-Path $releaseRoot 'cpanel-app'))
$zipPath = [IO.Path]::GetFullPath((Join-Path $releaseRoot '4k-visual-cpanel.zip'))

if (-not $appRoot.StartsWith($releaseRoot + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
  throw 'Refusing to build outside the release directory.'
}

$nodePath = (Get-Command node -ErrorAction Stop).Source

Push-Location $workspaceRoot
try {
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $workspaceRoot 'scripts\build-production.ps1')
  if ($LASTEXITCODE -ne 0) { throw 'Production build failed.' }
  & $nodePath (Join-Path $workspaceRoot 'scripts\check-production.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'Production artifact verification failed.' }

  New-Item -ItemType Directory -Path $releaseRoot -Force | Out-Null
  if (Test-Path -LiteralPath $appRoot) { Remove-Item -LiteralPath $appRoot -Recurse -Force }
  if (Test-Path -LiteralPath $zipPath) { Remove-Item -LiteralPath $zipPath -Force }
  New-Item -ItemType Directory -Path $appRoot -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $appRoot 'client') -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $appRoot 'server') -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $appRoot 'shared') -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $appRoot 'tmp') -Force | Out-Null

  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'client\dist') -Destination (Join-Path $appRoot 'client\dist') -Recurse
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'server\dist') -Destination (Join-Path $appRoot 'server\dist') -Recurse
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'shared\dist') -Destination (Join-Path $appRoot 'shared\dist') -Recurse
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'server\package.json') -Destination (Join-Path $appRoot 'server\package.json')
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'shared\package.json') -Destination (Join-Path $appRoot 'shared\package.json')
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'deployment\cpanel\app.js') -Destination (Join-Path $appRoot 'app.js')
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'deployment\cpanel\env.production.example') -Destination (Join-Path $appRoot 'env.production.example')
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'deployment\cpanel\CPANEL-README-HINDI.md') -Destination (Join-Path $appRoot 'CPANEL-README-HINDI.md')
  Copy-Item -LiteralPath (Join-Path $workspaceRoot 'PRODUCTION_CHECKLIST.md') -Destination (Join-Path $appRoot 'PRODUCTION_CHECKLIST.md')
  Set-Content -LiteralPath (Join-Path $appRoot 'tmp\restart.txt') -Value '' -NoNewline

  $runtimeManifest = @'
{
  "name": "4k-visual-video-downloader-production",
  "version": "1.0.0",
  "private": true,
  "workspaces": ["server", "shared"],
  "scripts": {
    "start": "node app.js",
    "seed:admin": "node server/dist/scripts/seed-admin.js"
  },
  "engines": { "node": ">=20.19.0", "npm": ">=10.0.0" }
}
'@
  [IO.File]::WriteAllText((Join-Path $appRoot 'package.json'), $runtimeManifest, [Text.UTF8Encoding]::new($false))
  $packageRequired = @(
    (Join-Path $appRoot 'client\dist\index.html'),
    (Join-Path $appRoot 'client\dist\assets'),
    (Join-Path $appRoot 'server\dist\index.js'),
    (Join-Path $appRoot 'shared\dist\index.js')
  )
  $packageMissing = @($packageRequired | Where-Object { -not (Test-Path -LiteralPath $_) })
  if ($packageMissing.Count -gt 0) { throw "cPanel package is incomplete: $($packageMissing -join ', ')" }
  Compress-Archive -Path (Join-Path $appRoot '*') -DestinationPath $zipPath -CompressionLevel Optimal
  Write-Host "cPanel package created: $zipPath"
} finally {
  Pop-Location
}
