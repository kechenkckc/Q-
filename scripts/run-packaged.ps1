$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root "dist\desktop-pet-win-x64\DesktopPet.exe"

if (-not (Test-Path $exe)) {
  & (Join-Path $PSScriptRoot "package-portable.ps1")
}

Start-Process -FilePath $exe
