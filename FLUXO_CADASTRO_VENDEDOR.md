# Fluxo Correto de Cadastro de Vendedor

## Problema Identificado
O cadastro estava criando usuários no banco de dados muito cedo (Passo 1), gerando usuários órfãos/incompletos se o processo fosse interrompido.

**Exemplo:** `sellerweller@modify.com` foi criado com dados temporários mas não completou o fluxo.

## Solução Implementada

### Novo Fluxo (Sem Usuários Órfãos)

1. **Passo 1: Email e Senha**
   - ✅ Validar email e senha
   - ✅ Salvar progresso no localStorage (NÃO cria no banco)
   - ✅ Avançar para Passo 2

2. **Passo 2: Dados Pessoais/Companhia**
   - ✅ Validar todos os dados do formulário
   - ✅ Salvar progresso no localStorage (NÃO cria/atualiza no banco)
   - ✅ Avançar para Passo 3

3. **Passo 3: Conectar Mercado Pago**
   - ✅ Iniciar OAuth do Mercado Pago
   - ✅ Ao retornar do callback, criar usuário completo usando `safeCreateUser`
   - ✅ `safeCreateUser` valida tudo e cria atomicamente (auth + users + seller_profiles)

### Vantagens

- ✅ **Zero usuários órfãos**: Usuário só é criado quando tudo está completo
- ✅ **Progresso salvo**: Usuário pode voltar e continuar de onde parou
- ✅ **Validação prévia**: Tudo é validado antes de criar qualquer registro
- ✅ **Rollback automático**: Se algo falhar, o `safeCreateUser` faz rollback completo
- ✅ **Dados recuperáveis**: localStorage permite resgatar dados preenchidos

### Armazenamento Local

- **localStorage key**: `seller_signup_progress`
- **Dados salvos**: Todo o estado do formulário + tipoVendedor + currentStep
- **Expiração**: Dados são limpos após criação bem-sucedida ou após 7 dias

### Quando Criar no Banco?

**APENAS após o Passo 3 (conexão Mercado Pago) ser completada**, usando `safeCreateUser` que:
1. Valida todos os dados
2. Cria no Auth
3. Cria na tabela users
4. Cria seller_profile
5. Faz rollback completo se qualquer etapa falhar

