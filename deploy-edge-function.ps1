# Script para fazer deploy da Edge Function send-email no Supabase
# Execute: .\deploy-edge-function.ps1

Write-Host "🚀 Deploy da Edge Function send-email" -ForegroundColor Cyan
Write-Host "======================================" -ForegroundColor Cyan
Write-Host ""

# Verificar se Supabase CLI está instalado
try {
    $supabaseVersion = supabase --version 2>&1
    Write-Host "✅ Supabase CLI encontrado: $supabaseVersion" -ForegroundColor Green
} catch {
    Write-Host "❌ Supabase CLI não encontrado!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Instale o Supabase CLI:" -ForegroundColor Yellow
    Write-Host "  npm install -g supabase" -ForegroundColor Yellow
    Write-Host ""
    exit 1
}

Write-Host ""

# Verificar se está logado no Supabase
Write-Host "🔐 Verificando autenticação..." -ForegroundColor Cyan
$loginCheck = supabase projects list 2>&1
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Você não está autenticado no Supabase!" -ForegroundColor Red
    Write-Host ""
    Write-Host "Execute primeiro:" -ForegroundColor Yellow
    Write-Host "  supabase login" -ForegroundColor Yellow
    Write-Host ""
    exit 1
}
Write-Host "✅ Autenticação OK" -ForegroundColor Green
Write-Host ""

# Verificar se a função existe
if (-not (Test-Path "supabase\functions\send-email\index.ts")) {
    Write-Host "❌ Arquivo da função não encontrado: supabase\functions\send-email\index.ts" -ForegroundColor Red
    exit 1
}
Write-Host "✅ Arquivo da função encontrado" -ForegroundColor Green
Write-Host ""

# Link do projeto (se ainda não estiver linkado)
Write-Host "🔗 Verificando link do projeto..." -ForegroundColor Cyan
if (-not (Test-Path ".supabase")) {
    Write-Host "⚠️  Projeto não está linkado. Linkando..." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Digite o Project ID do Supabase (ex: ubbihsxoyvkprmtaqile):" -ForegroundColor Yellow
    $projectId = Read-Host
    
    if ([string]::IsNullOrWhiteSpace($projectId)) {
        Write-Host "❌ Project ID não pode ser vazio!" -ForegroundColor Red
        exit 1
    }
    
    supabase link --project-ref $projectId
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Erro ao linkar projeto!" -ForegroundColor Red
        exit 1
    }
    Write-Host "✅ Projeto linkado com sucesso" -ForegroundColor Green
} else {
    Write-Host "✅ Projeto já está linkado" -ForegroundColor Green
}
Write-Host ""

# Deploy da função
Write-Host "📤 Fazendo deploy da função send-email..." -ForegroundColor Cyan
Write-Host ""
supabase functions deploy send-email --no-verify-jwt

if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "❌ Erro ao fazer deploy da função!" -ForegroundColor Red
    exit 1
}

Write-Host ""
Write-Host "✅ Deploy concluído com sucesso!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Próximos passos:" -ForegroundColor Cyan
Write-Host "  1. Configure a variável de ambiente RESEND_API_KEY no Supabase Dashboard" -ForegroundColor White
Write-Host "     (Settings > Edge Functions > Add secret)" -ForegroundColor Gray
Write-Host ""
Write-Host "  2. (Opcional) Configure FROM_EMAIL se quiser usar um email diferente" -ForegroundColor White
Write-Host "     Default: Modify <noreply@modifybr.com>" -ForegroundColor Gray
Write-Host ""
Write-Host "  3. Teste a função enviando uma NF-e" -ForegroundColor White
Write-Host ""
Write-Host "🎉 Tudo pronto! A função está no ar." -ForegroundColor Green
