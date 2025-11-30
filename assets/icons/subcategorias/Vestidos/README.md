# Ícones de Subcategorias de Vestidos

## Conversão Automática

Os SVGs são convertidos automaticamente para WebP usando o script:

```bash
npm run convert:svg
```

## Por que WebP?

✅ **~30% menor que PNG** - Reduz tamanho do bundle  
✅ **Mesma qualidade visual** - Sem perda perceptível  
✅ **Suporte nativo** - React Native suporta nativamente  
✅ **Apenas 1 arquivo por ícone** - React Native escala automaticamente  

## Resultado

- **5 arquivos WebP** (ao invés de 15 PNGs)
- **Tamanho total: ~3.4KB** (muito leve!)
- **48x48px** - Funciona bem em todas as densidades de tela

## Como funciona

O React Native automaticamente escala as imagens baseado na densidade da tela:
- Telas @1x: escala 48px → 24px
- Telas @2x: usa 48px diretamente
- Telas @3x: escala 48px → 72px

**Não precisa criar múltiplas densidades!** Um único arquivo @2x (48px) funciona perfeitamente.

