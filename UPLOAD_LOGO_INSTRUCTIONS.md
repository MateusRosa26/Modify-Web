# Instruções para Upload da Logo MODIFY

## Passo 1: Preparar a Imagem

1. Certifique-se de que você tem a imagem da logo salva no seu computador
2. A imagem deve estar no formato PNG, JPG ou SVG
3. Recomendado: nomeie o arquivo como `modify-logo.png`

## Passo 2: Upload no Supabase Storage

### Opção A: Upload Manual pelo Dashboard

1. Acesse o [Supabase Dashboard](https://supabase.com/dashboard)
2. Selecione o seu projeto
3. Vá para **Storage** no menu lateral
4. Verifique se existe um bucket chamado `logos`
   - Se não existir, crie um novo bucket:
     - Clique em "New bucket"
     - Nome: `logos`
     - Marque como **Público** (Public)
     - Clique em "Create bucket"
5. Clique no bucket `logos`
6. Clique em "Upload file"
7. Selecione o arquivo da logo (`modify-logo.png`)
8. Certifique-se de que o nome do arquivo seja exatamente `modify-logo.png`
9. Clique em "Upload"

### Opção B: Upload via Código (Console do Navegador)

1. Abra o console do navegador (F12) na página da aplicação
2. Execute o seguinte código:

```javascript
// Substitua com o caminho da sua imagem
const imageUrl = 'URL_DA_SUA_IMAGEM_AQUI'; // ou use um input de arquivo

async function uploadLogo() {
  const { supabase } = await import('./src/lib/supabase');
  const { uploadLogo } = await import('./src/utils/upload-logo');
  
  // Se você tem a imagem como URL
  const response = await fetch(imageUrl);
  const blob = await response.blob();
  const file = new File([blob], 'modify-logo.png', { type: 'image/png' });
  
  const result = await uploadLogo(file);
  console.log('Logo URL:', result);
}

uploadLogo();
```

### Opção C: Usar a Função Utilitária

1. Salve a imagem da logo na pasta `public/` do projeto com o nome `modify-logo.png`
2. Execute o script de upload (requer Node.js):

```typescript
// src/utils/upload-logo-script.ts
import { uploadLogo } from './upload-logo';
import * as fs from 'fs';
import * as path from 'path';

const logoPath = path.join(__dirname, '../../public/modify-logo.png');
const fileBuffer = fs.readFileSync(logoPath);
const file = new File([fileBuffer], 'modify-logo.png', { type: 'image/png' });

uploadLogo(file).then(url => {
  console.log('Logo carregada com sucesso:', url);
}).catch(error => {
  console.error('Erro ao carregar logo:', error);
});
```

## Passo 3: Verificar

1. Após o upload, a logo deve aparecer automaticamente na sidebar
2. Se não aparecer, verifique:
   - O bucket `logos` está público?
   - O nome do arquivo está exatamente como `modify-logo.png`?
   - A URL está acessível publicamente?

## URL Esperada

A logo deve estar acessível em:
```
https://[seu-projeto].supabase.co/storage/v1/object/public/logos/modify-logo.png
```

## Solução de Problemas

### Logo não aparece
- Verifique o console do navegador para erros
- Certifique-se de que o bucket está público
- Verifique se o nome do arquivo está correto

### Erro de CORS
- Configure as políticas CORS do bucket no Supabase Dashboard
- Permita acesso de todas as origens para o bucket `logos`

### Fallback para texto
- Se a imagem não carregar, o componente automaticamente mostrará "MODIFY" como texto
- Isso garante que a sidebar sempre tenha uma logo/identificação

