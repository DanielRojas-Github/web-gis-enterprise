[CmdletBinding()]
param(
  [string]$OutputPath = (Join-Path (Get-Location) ("backups\demo-postgis-{0}.dump" -f (Get-Date -Format 'yyyyMMdd-HHmmss'))),
  [string]$Database = 'gisdb',
  [string]$User = 'postgres'
)

$ErrorActionPreference = 'Stop'
$repositoryRoot = Split-Path -Parent $PSScriptRoot
$composeFile = Join-Path $repositoryRoot 'docker-compose.demo.yml'
$envFile = Join-Path $repositoryRoot '.env.demo'

if (-not (Test-Path -LiteralPath $composeFile)) {
  throw "No se encontró docker-compose.demo.yml en $repositoryRoot"
}

if (-not (Test-Path -LiteralPath $envFile)) {
  throw "No se encontró .env.demo. Cópialo desde .env.demo.example y complétalo primero."
}

$outputDirectory = Split-Path -Parent $OutputPath
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null

Push-Location $repositoryRoot
try {
  docker compose --env-file .env.demo -f docker-compose.demo.yml exec -T postgres pg_dump `
    --format=custom --no-owner --no-privileges --username=$User --dbname=$Database > $OutputPath

  if ($LASTEXITCODE -ne 0) {
    throw "pg_dump terminó con código $LASTEXITCODE"
  }
} finally {
  Pop-Location
}

$backup = Get-Item -LiteralPath $OutputPath
if ($backup.Length -eq 0) {
  throw "El respaldo generado está vacío: $OutputPath"
}

Write-Output "Respaldo creado: $($backup.FullName) ($($backup.Length) bytes)"
