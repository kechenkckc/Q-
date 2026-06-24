param(
  [string]$OutDir = "dist\desktop-pet-win-x64"
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$electronDist = Join-Path $root "node_modules\electron\dist"
$target = Join-Path $root $OutDir
$appDir = Join-Path $target "resources\app"

if (-not (Test-Path $electronDist)) {
  throw "Electron runtime was not found. Run npm install first."
}

if (Test-Path $target) {
  Remove-Item -LiteralPath $target -Recurse -Force
}

New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Path (Join-Path $electronDist "*") -Destination $target -Recurse -Force

New-Item -ItemType Directory -Force -Path $appDir | Out-Null
Copy-Item -Path (Join-Path $root "src") -Destination $appDir -Recurse -Force
Copy-Item -Path (Join-Path $root "assets") -Destination $appDir -Recurse -Force
Copy-Item -Path (Join-Path $root "package.json") -Destination $appDir -Force

Rename-Item -LiteralPath (Join-Path $target "electron.exe") -NewName "DesktopPet.exe"

Write-Host "Portable app created: $target"
