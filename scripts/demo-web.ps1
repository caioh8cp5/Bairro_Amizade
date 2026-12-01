# Gera a versão web de demonstração (banca / Demo Day) em app/dist.
# Usa app/.env.demo (projeto ce-conecta-demo, fora do git) no lugar do .env normal.
#   ./scripts/demo-web.ps1          -> gera app/dist
#   ./scripts/demo-web.ps1 -Serve   -> abre em modo de desenvolvimento no navegador
param([switch]$Serve)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $root 'app\.env.demo'
if (-not (Test-Path $envFile)) { throw "Falta $envFile (veja a seção Demonstração do README)." }

# Variáveis já definidas no processo têm prioridade sobre o app/.env
foreach ($line in Get-Content $envFile -Encoding UTF8) {
  if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*)$') { Set-Item "env:$($Matches[1])" $Matches[2] }
}

Push-Location (Join-Path $root 'app')
try {
  if ($Serve) { npx expo start --web --port 8090 }
  else {
    if (Test-Path dist) { Remove-Item dist -Recurse -Force }
    npx expo export --platform web --clear
  }
} finally { Pop-Location }
