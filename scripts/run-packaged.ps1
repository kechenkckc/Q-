$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$exe = Join-Path $root "dist\ragdoll-pet-win-x64\RagdollPet.exe"

if (-not (Test-Path $exe)) {
  & (Join-Path $PSScriptRoot "package-portable.ps1")
}

Start-Process -FilePath $exe
