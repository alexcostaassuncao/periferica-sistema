# Abre o sistema de TESTE no navegador: servidor local com o banco local (periferica-local.db),
# ja entrando como administrador de teste (nao precisa de login). Nao mexe no sistema online.
# Uso: clique duas vezes no atalho "Testar sistema Periferica" da Area de Trabalho.
# Deixe a janela preta aberta enquanto testa; feche-a para desligar o sistema de teste.
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
$port = 3001
$url = "http://localhost:$port/inicio.html"

function Test-Pronto {
  try { $me = Invoke-RestMethod "http://localhost:$port/api/auth/me" -TimeoutSec 3; return $me.id -eq 'local-test' } catch { return $false }
}

if (Test-Pronto) {
  Write-Host 'O sistema de teste ja esta aberto. Abrindo o navegador...'
  Start-Process $url
  exit
}

# Um servidor antigo (sem o acesso de teste) pode estar ocupando a porta: fecha e abre de novo.
$antigos = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
foreach ($p in $antigos) { Stop-Process -Id $p -Force -ErrorAction SilentlyContinue }
if ($antigos) { Start-Sleep -Seconds 2 }

Write-Host ''
Write-Host '  Iniciando o sistema de teste da Periferica...'
Write-Host '  O navegador abre sozinho quando estiver pronto (leva uns 20 segundos).'
Write-Host '  DEIXE ESTA JANELA ABERTA enquanto testa. Para desligar, feche esta janela.'
Write-Host ''

$env:LOCAL_AUTH_BYPASS = '1'
# Espera o sistema responder e abre o navegador.
Start-Job -ArgumentList $url, $port -ScriptBlock {
  param($u, $p)
  for ($i = 0; $i -lt 120; $i++) {
    try { Invoke-WebRequest "http://localhost:$p/login.html" -UseBasicParsing -TimeoutSec 3 | Out-Null; Start-Process $u; return } catch { Start-Sleep -Seconds 2 }
  }
} | Out-Null

npm run dev -- -p $port
