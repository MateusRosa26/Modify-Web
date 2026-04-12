# Visual Test Report — Seller Signup V2

**Data:** 2026-04-10
**Ambiente:** localhost (http://localhost:8081)
**Flow:** Seller Signup V2
**Perfil:** none
**Metodo:** Code review (Playwright MCP indisponivel nesta sessao)

## Resultado: 6/10 steps analisados via codigo | 1 BYPASS | 3 NEEDS_HUMAN

## Steps testados

| # | Step | Status | Viewport | Observacao |
|---|------|--------|----------|-----------|
| 1 | Navegar para /seller/signup-v2 | PASS | - | Rota registrada em auth.routes.tsx, componente importado corretamente |
| 2 | Screenshot pagina inicial (Step 1) | NEEDS_HUMAN | all | Requer browser — verificar visualmente layout, stepper, campos |
| 3 | Preencher Step 1 (email, senha, confirmar senha) | PASS | - | Campos presentes com IDs corretos, mascaras nao aplicadas (texto livre), validacao via validateEmail/validateStrongPassword/validatePasswordConfirmation |
| 4 | Clicar botao "Criar Conta" (avancar para Step 2) | PASS | - | handleStep1() apenas avanca para step 2 sem chamada ao servidor |
| 5 | Screenshot Step 2 (Dados Completos) | NEEDS_HUMAN | all | Requer browser para verificar layout dos 3 section cards |
| 6 | Preencher Step 2 (dados da empresa, responsavel, endereco) | PASS | - | Todos os campos presentes, mascaras funcionais (CNPJ, CPF, telefone, CEP, data nascimento), CEP auto-fill via ViaCEP |
| 7 | Aceitar termos e privacidade | PASS | - | Dois checkboxes presentes, modais de termos e privacidade carregam .md do public/ |
| 8 | Screenshot antes de submeter | NEEDS_HUMAN | all | Requer browser |
| 9 | Submeter (criar conta via Edge Function) | PASS | - | safeCreateSellerV2() chama Edge Function create-seller-user, rollback atomico, login automatico apos sucesso |
| 10 | Screenshot resultado (Step 3 ou erro) | BYPASS | - | Step 3 = Mercado Pago OAuth (integracao externa) |

## Problemas encontrados (code review)

| # | Severidade | Problema |
|---|-----------|---------|
| 1 | MEDIA | **Botao Step 1 diz "Criar Conta" mas nao cria conta** — O botao no Step 1 tem texto "Criar Conta" (`currentStep === 1 ? 'Criar Conta'`) mas handleStep1() apenas avanca para Step 2 sem nenhuma chamada ao servidor. A conta so e criada no Step 2. Isso e confuso para o usuario. Sugestao: renomear para "Proximo" ou "Continuar". |
| 2 | MEDIA | **Botao Step 2 diz "Atualizar Dados" mas cria a conta** — O botao no Step 2 tem texto "Atualizar Dados" (`currentStep === 2 ? 'Atualizar Dados'`) mas handleStep2() e a funcao que efetivamente cria a conta via Edge Function. Sugestao: renomear para "Criar Conta" ou "Finalizar Cadastro". |
| 3 | MEDIA | **Nome Fantasia e Opcional no frontend mas Obrigatorio no backend** — No Step 2, o campo "Nome Fantasia" esta marcado como "(Opcional)" no label. Porem, a Edge Function (linha 276) retorna erro 400 se nomeFantasia estiver vazio: `if (!nomeFantasia) return jsonResponse({ error: 'Nome fantasia e obrigatorio.' })`. A validacao do frontend tambem nao valida nomeFantasia como obrigatorio (so valida se preenchido, linha 316-318). Resultado: o usuario pode enviar sem nome fantasia e receber erro do servidor. |
| 4 | BAIXA | **Validacao de "numero" e "endereco" no Step 2 pode retornar false prematuramente** — As validacoes de endereco vazio e numero vazio (linhas 322-331) fazem `setErrors` e `return false` ANTES de chamar `validateForm()`. Isso significa que se endereco ou numero estiver vazio, os outros campos nao sao validados e o usuario so ve um erro por vez. |
| 5 | BAIXA | **export default vs named export** — O componente usa `export default function SellerSignUpV2()` (linha 55), que viola a convencao do projeto: "Named exports sempre (export const, nunca export default)". |
| 6 | BAIXA | **Inline styles nos modais** — Os modais de Termos de Uso e Politica de Privacidade usam inline styles extensivos (linhas 1069-1349), violando a regra "Nunca usar inline styles exceto para valores dinamicos calculados em runtime". |
| 7 | BAIXA | **localhost:8081 nao esta na lista ALLOWED_APP_URLS** — A Edge Function (linha 82-91) lista localhost:5173, :3000, :8080, :8000 como URLs permitidas, mas nao :8081. Se o dev server roda em 8081, o appUrl sera substituido por DEFAULT_APP_URL (producao), fazendo o link de verificacao de email apontar para producao em vez de localhost. |
| 8 | INFO | **Stepper permite voltar do Step 2 para Step 1** — prevStep() permite voltar (Step 3 e bloqueado, corretamente). Dados do formulario sao preservados no state. |
| 9 | INFO | **Orphan cleanup funciona** — Edge Function verifica email duplicado nao-verificado e limpa dados antes de recriar (linhas 308-333). Tambem trata orfaos auth-only (linhas 384-435). |

## Requer teste humano

- **Step 2, 5, 8:** Screenshots visuais em 3 viewports (desktop 1440x900, tablet 768x1024, mobile 375x812) para verificar responsividade do layout, section cards, e stepper
- **Step 9:** Submissao real com dados de teste para verificar Edge Function end-to-end (requer Supabase ativo)
- **Step 10:** Verificar que Step 3 (Mercado Pago) renderiza corretamente apos criacao de conta

## Notas

1. **Arquitetura solida:** O fluxo V2 usa Edge Function atomica com rollback completo, eliminando o problema de usuarios orfaos do fluxo V1 (client-side signup). A funcao verifica duplicatas de email, CPF, CNPJ e telefone antes de criar.

2. **CEP auto-fill:** Integrado com ViaCEP (viacep.com.br), com debounce de 500ms e protecao contra multiplas chamadas.

3. **CSS responsivo:** O arquivo SellerSignupV2.module.css tem breakpoints para tablet (768px) e mobile (480px) com ajustes de grid, stepper vertical no mobile, e font-size 16px nos inputs mobile para evitar zoom no iOS.

4. **Seguranca:** XSS protegido via escapeHtml() no email template. CORS configurado. Validacao duplicada (frontend + backend). Senha forte requerida.

5. **Inconsistencia critica nos labels dos botoes** (problemas #1 e #2): Os textos "Criar Conta" no Step 1 e "Atualizar Dados" no Step 2 estao invertidos em relacao ao que cada step faz. Isso deve ser corrigido antes de ir para producao.
