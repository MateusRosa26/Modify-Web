# 🛡️ BACKUP: me-shipping-purchase

**Data do Backup:** 2026-02-01  
**Versão Original:** 34  
**Motivo:** Adicionar CORS para corrigir erro de bloqueio do navegador

## ⚠️ Como Restaurar

Se a versão atualizada quebrar, use este comando para restaurar:

```bash
# Via MCP Supabase
get_edge_function -> function_slug: "me-shipping-purchase-rollback"
deploy_edge_function -> restaurar código completo
```

## 📝 Notas

- **Função original**: `me-shipping-purchase` (versão 34)
- **Problema identificado**: Falta de headers CORS causando bloqueio no navegador
- **Solução aplicada**: Adicionar CORS headers em todas as respostas
- **Teste**: Upload de NF-e + compra automática de etiqueta

## 🔍 Código Original

O código completo está disponível via MCP:
- Server: `user-supabase`
- Tool: `get_edge_function`
- Params: `{ "project_id": "ubbihsxoyvkprmtaqile", "function_slug": "me-shipping-purchase" }`

**Hash SHA256 da versão 34:**
```
22dd4ce81b76ed91aa38e56474878d69631f39d925f0478f27387866ca1e586a
```

## ✅ Verificação

Se precisar restaurar, verifique se o hash SHA256 corresponde ao backup.
