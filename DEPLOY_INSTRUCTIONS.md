# Instruções de Deploy - Modify Web

## Problema Identificado

O site funciona localmente mas não funciona no domínio quando você clica em "Meus Produtos". Isso acontece porque o servidor web precisa ser configurado para redirecionar todas as rotas para o `index.html` para que o React Router funcione corretamente.

## Solução

Foram criados arquivos de configuração para diferentes plataformas de hospedagem:

### 1. **Netlify** 
- Arquivo: `public/_redirects`
- Já está configurado! Basta fazer o redeploy.

### 2. **Vercel**
- Arquivo: `public/vercel.json`
- Já está configurado! Basta fazer o redeploy.

### 3. **Apache (Hostinger, cPanel, etc.)**
- Arquivo: `public/.htaccess`
- Já está configurado! Basta fazer o redeploy.

### 4. **Nginx**
Se você estiver usando Nginx, adicione esta configuração no seu arquivo de configuração do servidor:

```nginx
location / {
  try_files $uri $uri/ /index.html;
}
```

## Como Fazer o Deploy

### Passo 1: Rebuild do Projeto
```bash
npm run build
```

### Passo 2: Deploy
Faça o upload da pasta `dist` para o seu servidor ou faça o redeploy na sua plataforma de hospedagem.

### Passo 3: Verificação
Após o deploy, teste acessando diretamente a URL:
- `https://seudominio.com/seller/products`
- `https://seudominio.com/seller-dashboard`

Se ainda não funcionar, verifique qual servidor web você está usando e aplique a configuração correspondente.

## Plataformas Comuns

### Hostinger
1. Acesse o cPanel
2. Vá em "File Manager"
3. Certifique-se de que o arquivo `.htaccess` está na raiz do seu site
4. O arquivo já foi criado em `public/.htaccess` e será copiado durante o build

### Vercel
1. Faça push para o GitHub
2. O Vercel detectará automaticamente o `vercel.json`
3. O deploy será feito automaticamente

### Netlify
1. Faça push para o GitHub ou arraste a pasta `dist`
2. O Netlify detectará automaticamente o `_redirects`
3. O deploy será feito automaticamente

## Testando Localmente

Para testar se o build está correto localmente:

```bash
npm run build
npm run preview
```

Então tente acessar: `http://localhost:4173/seller/products`

## Suporte

Se ainda tiver problemas, verifique:
1. Qual plataforma de hospedagem você está usando?
2. Qual servidor web (Apache, Nginx, etc.)?
3. Verifique os logs de erro do servidor

