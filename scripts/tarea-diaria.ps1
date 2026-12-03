# Ejecuta la sincronización diaria y una copia de seguridad con retención.
# Pensado para el Programador de tareas de Windows.

$ErrorActionPreference = 'Stop'

$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

$bun = (Get-Command bun -ErrorAction Stop).Source

Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Iniciando sync diaria..."
& $bun run sync:daily

if ($LASTEXITCODE -ne 0) {
  throw "La sincronización diaria terminó con código $LASTEXITCODE"
}

Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Creando backup..."
& $bun run server/jobs/backup.js --keep=7

if ($LASTEXITCODE -ne 0) {
  throw "El backup terminó con código $LASTEXITCODE"
}

Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] Tarea completada."
