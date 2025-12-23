# Solução para Problemas de Cache

Se as atualizações não estão aparecendo no navegador, siga estes passos:

## 1. Limpar Cache do Navegador

### Chrome/Edge:
- Pressione **Ctrl + Shift + Delete**
- Selecione "Imagens e arquivos em cache"
- Clique em "Limpar dados"
- OU pressione **Ctrl + F5** na página

### Firefox:
- Pressione **Ctrl + Shift + Delete**
- Selecione "Cache"
- Clique em "Limpar agora"
- OU pressione **Ctrl + F5** na página

## 2. Recarregar Forçado
- **Windows/Linux**: `Ctrl + F5` ou `Ctrl + Shift + R`
- **Mac**: `Cmd + Shift + R`

## 3. Reiniciar o Servidor

1. Pare o servidor (Ctrl + C no terminal)
2. Execute novamente: `npm run dev`
3. Aguarde o servidor iniciar completamente
4. Recarregue a página com Ctrl + F5

## 4. Verificar se o Arquivo foi Salvo

O arquivo `src/pages/user/addresses/UserAddresses.css` deve ter as seguintes propriedades:

- `.btn-back` com `display: inline-flex` e `vertical-align: middle`
- `.addresses-title` com `display: inline-block` e `vertical-align: middle`
- Ambos com `line-height: 1.5`

## 5. Modo Desenvolvedor

1. Abra as Ferramentas de Desenvolvedor (F12)
2. Vá na aba "Network"
3. Marque "Disable cache"
4. Recarregue a página

