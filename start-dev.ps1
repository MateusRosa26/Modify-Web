# Script PowerShell para iniciar o servidor de desenvolvimento e abrir o navegador
Write-Host "🚀 Iniciando servidor de desenvolvimento..." -ForegroundColor Green

# Matar processos Node existentes na porta 5173 (opcional)
$port = 5173
$processes = Get-NetTCPConnection -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
if ($processes) {
    Write-Host "⚠️  Encerrando processos existentes na porta $port..." -ForegroundColor Yellow
    $processes | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Seconds 2
}

# Iniciar o servidor
Write-Host "📦 Executando npm run dev..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd 'C:\Programação\Site\Modify-Web'; npm run dev" -WindowStyle Normal

# Aguardar o servidor iniciar
Write-Host "⏳ Aguardando servidor iniciar..." -ForegroundColor Yellow
Start-Sleep -Seconds 6

# Verificar se o servidor está rodando
$maxAttempts = 15
$attempt = 0
$serverReady = $false

while ($attempt -lt $maxAttempts -and -not $serverReady) {
    $connection = Test-NetConnection -ComputerName localhost -Port $port -WarningAction SilentlyContinue -InformationLevel Quiet
    if ($connection) {
        $serverReady = $true
        Write-Host "✅ Servidor está rodando!" -ForegroundColor Green
    } else {
        $attempt++
        Write-Host "⏳ Tentativa $attempt/$maxAttempts..." -ForegroundColor Yellow
        Start-Sleep -Seconds 2
    }
}

if ($serverReady) {
    # Abrir o navegador
    Write-Host "🌐 Abrindo navegador em http://localhost:$port..." -ForegroundColor Cyan
    Start-Process "http://localhost:$port"
    Write-Host "✅ Navegador aberto! Servidor rodando em http://localhost:$port" -ForegroundColor Green
} else {
    Write-Host "❌ Servidor não iniciou. Verifique os erros acima." -ForegroundColor Red
    Write-Host "💡 Tente executar manualmente: npm run dev" -ForegroundColor Yellow
}

