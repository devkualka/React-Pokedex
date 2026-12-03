# Registra la tarea diaria de sincronización y backup en Windows.
# Uso: powershell -ExecutionPolicy Bypass -File scripts/registrar-tarea.ps1
# Puede requerir una consola elevada según la configuración del equipo.

param(
  [string]$Hora = '08:00'
)

$ErrorActionPreference = 'Stop'

$script = Join-Path $PSScriptRoot 'tarea-diaria.ps1'
$accion = New-ScheduledTaskAction `
  -Execute 'powershell.exe' `
  -Argument "-NoProfile -ExecutionPolicy Bypass -File `"$script`""

$disparador = New-ScheduledTaskTrigger -Daily -At $Hora

Register-ScheduledTask `
  -TaskName 'Pokedex Cartas - Sync diaria' `
  -Action $accion `
  -Trigger $disparador `
  -Description 'Sincroniza cartas vistas, descubre sets nuevos y crea un backup de SQLite.' `
  -Force | Out-Null

Write-Host "Tarea registrada para todos los días a las $Hora."
Write-Host "Puedes revisarla en el Programador de tareas de Windows."
