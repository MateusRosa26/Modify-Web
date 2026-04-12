# Planejamento: Nova Seção de Tamanhos do Modal de Criação de Tabela

## 1. Visão Geral

Refatorar completamente a seção "Tamanhos" do modal `CreateSizeTableModal` para oferecer uma experiência de preenchimento em formato de tabela, similar a uma planilha, onde o usuário pode:
- Gerenciar tamanhos (adicionar, remover, renomear)
- Gerenciar medidas/colunas (adicionar, remover, renomear)
- Preencher valores mínimos e máximos para cada combinação tamanho × medida
- Ter defaults inteligentes baseados na categoria, subcategoria e gênero selecionados
- Botão para limpar dados e começar do zero

---

## 2. Requisitos Funcionais

### 2.1 Gerenciamento de Tamanhos (Linhas)
- [ ] Adicionar novos tamanhos
- [ ] Remover tamanhos existentes
- [ ] Renomear tamanhos livremente (PP, P, M, G, GG, XG, N1, N2, 34, 35, etc.)
- [ ] Reordenar tamanhos (drag & drop opcional, ou setas)

### 2.2 Gerenciamento de Medidas (Colunas)
- [ ] Adicionar novas medidas/colunas
- [ ] Remover medidas existentes
- [ ] Renomear medidas livremente (Torax, Cintura, Quadril, Comprimento, Ombro a Ombro, Manga, etc.)
- [ ] Cada medida tem dois campos: Min e Max

### 2.3 Preenchimento em Tabela
- [ ] Layout em formato de tabela/grid
- [ ] Cabeçalho fixo com nomes das medidas
- [ ] Coluna fixa com nomes dos tamanhos
- [ ] Células editáveis para Min/Max de cada medida
- [ ] Navegação por Tab entre campos
- [ ] Responsividade: em telas menores, quebrar em cards por medida
- [ ] **Botão "Limpar Tabela"** para resetar todos os dados

### 2.4 Defaults Inteligentes
- [ ] Ao selecionar categoria + gênero, preencher automaticamente:
  - Tamanhos padrão (PP, P, M, G, GG, XG ou numeração específica)
  - Medidas padrão da categoria
  - Valores padrão de medidas pré-preenchidos
- [ ] **Prioridade de defaults**: Subcategoria específica > Categoria pai
- [ ] **Conflito de gênero**: Mostrar aviso e deixar usuário escolher qual padrão usar
- [ ] Subcategorias não mapeadas: usar defaults da categoria pai

### 2.5 Validações
- [ ] Min deve ser menor ou igual a Max (quando ambos preenchidos)
- [ ] Valores entre 0 e 300 cm
- [ ] Pelo menos um tamanho é obrigatório
- [ ] Nome do tamanho não pode ser vazio
- [ ] Nomes de tamanhos não podem ser duplicados

### 2.6 Tabelas Reutilizáveis (IMPORTANTE)

> **Princípio Central:** Uma tabela de tamanhos criada pelo vendedor pode ser usada em **múltiplos produtos e contextos**, evitando duplicação e poluição na página de gerenciamento.

#### Conceito
- [ ] A tabela é criada **uma única vez** com nome, tamanhos e medidas
- [ ] A mesma tabela pode ser **associada a diferentes produtos** de diferentes categorias
- [ ] Os **defaults servem apenas como ponto de partida** - o vendedor pode personalizar
- [ ] O vendedor **escolhe** qual tabela existente usar ou cria uma nova

#### Exemplo de Uso
```
Vendedor cria: "Tabela Feminina PP-GG"
├── Tamanhos: PP, P, M, G, GG
├── Medidas: Busto, Cintura, Quadril
└── Valores: (preenchidos pelo vendedor)

Essa MESMA tabela pode ser usada em:
├── Vestido Floral (Vestidos > Feminino)
├── Blusa Básica (Blusas > Feminino)
├── Saia Midi (Saias > Feminino)
└── Macacão Longo (Macacões > Feminino)
```

#### Fluxo de Seleção no Produto
1. Vendedor seleciona categoria/subcategoria do produto
2. Sistema exibe **tabelas compatíveis** (que tenham medidas relevantes)
3. Vendedor pode:
   - **Usar tabela existente** → Seleciona da lista
   - **Criar nova tabela** → Abre modal de criação com defaults sugeridos
   - **Duplicar e editar** → Copia tabela existente como base

#### Compatibilidade de Tabelas
- Uma tabela é **compatível** se tiver pelo menos uma medida relevante para a categoria
- Tabelas com medidas extras são aceitas (medidas não usadas são ignoradas no produto)
- Sistema pode **sugerir** tabelas mais adequadas baseado nas medidas da categoria

#### Benefícios
- ✅ Página de tabelas limpa e organizada
- ✅ Vendedor não precisa recriar tabelas similares
- ✅ Consistência de medidas entre produtos da mesma linha
- ✅ Facilidade de atualização (alterar uma tabela reflete em todos os produtos)

---

## 3. Estrutura de Dados

### 3.1 Interface Atual (manter compatibilidade)
```typescript
interface SizeData {
  size: string;              // Nome do tamanho: "PP", "M", "42", etc.
  measurements: string;      // String legada para compatibilidade
  bust_min?: number;
  bust_max?: number;
  waist_min?: number;
  waist_max?: number;
  hips_min?: number;
  hips_max?: number;
  length_min?: number;
  length_max?: number;
  sleeve_min?: number;
  sleeve_max?: number;
}
```

### 3.2 Nova Interface Interna (para o editor)
```typescript
interface MeasurementColumn {
  id: string;                // UUID para identificação única
  name: string;              // Nome da medida: "Torax", "Cintura", etc.
  key?: string;              // Chave para campos estruturados: "bust", "waist", etc.
}

interface SizeRow {
  id: string;                // UUID para identificação única
  name: string;              // Nome do tamanho: "PP", "M", etc.
  measurements: {
    [columnId: string]: {
      min?: number;
      max?: number;
    };
  };
}

interface TableEditorState {
  columns: MeasurementColumn[];
  rows: SizeRow[];
}
```

### 3.3 Mapeamento de Medidas Conhecidas
```typescript
const KNOWN_MEASUREMENTS: Record<string, { key: string; aliases: string[] }> = {
  'Torax': { key: 'bust', aliases: ['Tórax', 'Busto', 'Peito'] },
  'Cintura': { key: 'waist', aliases: [] },
  'Quadril': { key: 'hips', aliases: [] },
  'Comprimento': { key: 'length', aliases: ['Altura'] },
  'Manga': { key: 'sleeve', aliases: [] },
  'Ombro a Ombro': { key: 'shoulder', aliases: ['Ombro'] },
  'Coxa': { key: 'thigh', aliases: [] },
  'Pescoço': { key: 'neck', aliases: ['Gola', 'Pescoço (Gola)'] },
  'Circunferência do dedo': { key: 'finger', aliases: [] },
  'Comprimento do pé': { key: 'foot', aliases: [] },
};
```

---

## 4. Defaults por Categoria e Subcategoria

### 4.1 Regras de Prioridade

1. **Subcategoria específica mapeada** → Usar defaults da subcategoria (ignora categoria pai)
2. **Subcategoria não mapeada** → Usar defaults da categoria pai
3. **Conflito de gênero** → Mostrar aviso e deixar usuário escolher

### 4.2 Categorias com Diferença por Gênero

| Categoria | Gênero | Medidas | Tamanhos |
|-----------|--------|---------|----------|
| **Camisetas e Tops** | Masculino/Unissex | Torax, Comprimento, Ombro a Ombro | PP, P, M, G, GG, XG |
| **Camisetas e Tops** | Feminino | Busto, Comprimento, Ombro a Ombro | PP, P, M, G, GG |
| **Casacos & Jaquetas** | Masculino/Unissex | Torax, Comprimento, Ombro a Ombro | PP, P, M, G, GG, XG |
| **Casacos & Jaquetas** | Feminino | Busto, Comprimento, Ombro a Ombro | PP, P, M, G, GG, XG |
| **Calças** | Masculino/Unissex | Cintura, Quadril, Coxa | BR 36 a BR 52 |
| **Calças** | Feminino | Cintura, Quadril, Coxa | BR 32 a BR 48 |
| **Shorts e Bermudas** | Masculino/Unissex | Cintura, Quadril, Coxa | PP, P, M, G, GG, XG |
| **Shorts e Bermudas** | Feminino | Cintura, Quadril, Coxa | BR 32 a BR 48 |
| **Saias** | Feminino | Cintura, Quadril | PP, P, M, G, GG |
| **Saias** | Unissex | Cintura, Quadril | PP, P, M, G, GG |
| **Vestidos** | Feminino | Busto, Cintura, Quadril | PP, P, M, G, GG |
| **Vestidos** | Unissex | Torax, Cintura, Quadril | PP, P, M, G, GG |
| **Macacões** | Masculino | Busto, Cintura, Quadril | PP, P, M, G, GG |
| **Macacões** | Feminino | Busto, Cintura, Quadril | PP, P, M, G, GG |

> **⚠️ AVISO**: Quando o usuário selecionar múltiplos gêneros em categorias com tamanhos/medidas diferentes, exibir modal de escolha.

### 4.3 Categorias com Tabelas Específicas por Gênero

| Categoria | Gênero | Medidas | Tamanhos |
|-----------|--------|---------|----------|
| **Calçados** | Masc, Fem, Unissex | Comprimento do pé | BR 33 a BR 46 |
| **Íntima e Homewear** | Masc/Unissex | Torax, Cintura, Quadril | PP, P, M, G, GG |
| **Íntima e Homewear** | Feminino | Busto, Cintura, Quadril | PP, P, M, G, GG |
| **Praia** | Feminino | Busto, Cintura, Quadril | PP, P, M, G, GG |
| **Bolsas e Acessórios** | - | Largura, Altura, Profundidade | Único |

### 4.4 Subcategorias com Defaults Específicos

| Subcategoria | Categoria Pai | Gênero | Medidas | Tamanhos |
|--------------|---------------|--------|---------|----------|
| **Camisas** | Blusas e Camisas | Masc/Unissex | Comprimento, Pescoço (Gola), Torax, Cintura | N1, N2, N3, N4, N5, N6 |
| **Blusas** | Blusas e Camisas | Feminino | Comprimento, Busto, Cintura, Quadril | PP, P, M, G, GG |
| **Camisa de Time** | Blusas e Camisas | Masc/Unissex | Torax, Comprimento, Ombro a Ombro | PP, P, M, G, GG, XG |
| **Camisa de Time** | Blusas e Camisas | Feminino | Busto, Comprimento, Ombro a Ombro | PP, P, M, G, GG |
| **Meia** | Calçados | Unissex | Comprimento do pé | BR 33-36, BR 37-39, BR 40-42, BR 43-46 |
| **Sunga** | Praia | Masculino | Cintura | P, M, G, GG |
| **Cueca** | Íntima e Homewear | Masculino | Cintura | PP, P, M, G, GG |
| **Calcinha** | Íntima e Homewear | Feminino | Cintura, Quadril | PP, P, M, G, GG |
| **Sutiã** | Íntima e Homewear | Feminino | Torax, Busto | 36, 38, 40, 42, 44, 46, 48, 50 |
| **Cintos** | Bolsas e Acessórios | Unissex | Cintura | P, M, G, GG |
| **Anéis** | Bolsas e Acessórios | Unissex | Circunferência do dedo | 8-28 (pares)

---

## 5. Valores Padrão Pré-Preenchidos (Dados do Banco)

> **Fonte:** Dados extraídos das tabelas `category_size_tables` e `subcategory_size_tables` do banco de dados.

---

### 5.1 Camisetas e Tops

#### Masculino e Unissex
| Tamanho | Torax Min | Torax Max | Comprimento Min | Comprimento Max | Ombro a Ombro Min | Ombro a Ombro Max |
|---------|-----------|-----------|-----------------|-----------------|-------------------|-------------------|
| PP | 80 | 84 | 70 | 72 | 42 | 44 |
| P | 88 | 92 | 72 | 74 | 44 | 46 |
| M | 96 | 100 | 74 | 76 | 46 | 48 |
| G | 104 | 108 | 76 | 78 | 48 | 50 |
| GG | 112 | 116 | 78 | 80 | 50 | 52 |
| XG | 120 | 124 | 80 | 82 | 52 | 54 |

#### Feminino
| Tamanho | Busto Min | Busto Max | Comprimento Min | Comprimento Max | Ombro a Ombro Min | Ombro a Ombro Max |
|---------|-----------|-----------|-----------------|-----------------|-------------------|-------------------|
| PP | 78 | 82 | 58 | 60 | 35 | 37 |
| P | 84 | 88 | 60 | 62 | 36 | 38 |
| M | 92 | 96 | 62 | 64 | 37 | 39 |
| G | 100 | 104 | 64 | 66 | 38 | 40 |
| GG | 107 | 111 | 66 | 68 | 39 | 41 |

---

### 5.2 Blusas e Camisas

#### Camisas (Subcategoria - Masculino e Unissex)
| Tamanho | Comprimento Min | Comprimento Max | Pescoço (Gola) Min | Pescoço (Gola) Max | Torax Min | Torax Max | Cintura Min | Cintura Max |
|---------|-----------------|-----------------|--------------------|--------------------|-----------|-----------|-------------|-------------|
| N1 | 74 | 76 | 37 | 38 | 90 | 96 | 78 | 84 |
| N2 | 76 | 78 | 39 | 40 | 96 | 102 | 84 | 90 |
| N3 | 78 | 80 | 41 | 42 | 102 | 108 | 90 | 96 |
| N4 | 80 | 82 | 43 | 44 | 108 | 114 | 96 | 102 |
| N5 | 82 | 84 | 45 | 46 | 114 | 120 | 102 | 108 |
| N6 | 84 | 86 | 47 | 48 | 120 | 126 | 108 | 114 |

#### Blusas (Subcategoria - Feminino)
| Tamanho | Comprimento Min | Comprimento Max | Busto Min | Busto Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------------|-----------------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 58 | 60 | 78 | 82 | 60 | 64 | 88 | 92 |
| P | 60 | 62 | 84 | 88 | 66 | 70 | 94 | 98 |
| M | 62 | 64 | 92 | 96 | 74 | 78 | 102 | 106 |
| G | 64 | 66 | 100 | 104 | 82 | 86 | 110 | 114 |
| GG | 66 | 68 | 107 | 111 | 90 | 94 | 117 | 121 |

#### Camisa de Time (Subcategoria - Masculino e Unissex)
| Tamanho | Torax Min | Torax Max | Comprimento Min | Comprimento Max | Ombro a Ombro Min | Ombro a Ombro Max |
|---------|-----------|-----------|-----------------|-----------------|-------------------|-------------------|
| PP | 80 | 84 | 70 | 72 | 42 | 44 |
| P | 88 | 92 | 74 | 74 | 44 | 46 |
| M | 96 | 100 | 74 | 76 | 46 | 48 |
| G | 104 | 108 | 76 | 78 | 48 | 50 |
| GG | 112 | 116 | 78 | 80 | 50 | 52 |
| XG | 120 | 124 | 80 | 82 | 52 | 54 |

#### Camisa de Time (Subcategoria - Feminino)
| Tamanho | Busto Min | Busto Max | Comprimento Min | Comprimento Max | Ombro a Ombro Min | Ombro a Ombro Max |
|---------|-----------|-----------|-----------------|-----------------|-------------------|-------------------|
| PP | 78 | 82 | 58 | 60 | 35 | 37 |
| P | 84 | 88 | 60 | 62 | 36 | 38 |
| M | 92 | 96 | 62 | 64 | 37 | 39 |
| G | 100 | 104 | 64 | 66 | 38 | 40 |
| GG | 107 | 111 | 66 | 68 | 39 | 41 |

---

### 5.3 Casacos & Jaquetas

#### Masculino e Unissex
| Tamanho | Torax Min | Torax Max | Comprimento Min | Comprimento Max | Ombro a Ombro Min | Ombro a Ombro Max |
|---------|-----------|-----------|-----------------|-----------------|-------------------|-------------------|
| PP | 80 | 84 | 71 | 74 | 43 | 45 |
| P | 88 | 92 | 73 | 76 | 45 | 47 |
| M | 96 | 100 | 75 | 78 | 47 | 49 |
| G | 104 | 108 | 77 | 80 | 49 | 51 |
| GG | 112 | 116 | 79 | 82 | 51 | 53 |
| XG | 120 | 124 | 81 | 84 | 53 | 55 |

#### Feminino
| Tamanho | Busto Min | Busto Max | Comprimento Min | Comprimento Max | Ombro a Ombro Min | Ombro a Ombro Max |
|---------|-----------|-----------|-----------------|-----------------|-------------------|-------------------|
| PP | 78 | 82 | 60 | 62 | 36 | 38 |
| P | 84 | 88 | 62 | 64 | 37 | 39 |
| M | 92 | 96 | 64 | 66 | 38 | 40 |
| G | 100 | 104 | 66 | 68 | 39 | 41 |
| GG | 107 | 111 | 68 | 70 | 40 | 42 |
| XG | 114 | 118 | 70 | 72 | 41 | 43 |

---

### 5.4 Calças

#### Masculino e Unissex
| Tamanho | Cintura Min | Cintura Max | Quadril Min | Quadril Max | Coxa Min | Coxa Max |
|---------|-------------|-------------|-------------|-------------|----------|----------|
| BR 36 | 72 | 75 | 88 | 92 | 52 | 54 |
| BR 38 | 75 | 78 | 92 | 96 | 54 | 56 |
| BR 40 | 78 | 81 | 96 | 100 | 56 | 58 |
| BR 42 | 81 | 84 | 100 | 104 | 58 | 60 |
| BR 44 | 84 | 87 | 104 | 108 | 60 | 62 |
| BR 46 | 87 | 90 | 108 | 112 | 62 | 64 |
| BR 48 | 90 | 93 | 112 | 116 | 64 | 66 |
| BR 50 | 93 | 96 | 116 | 120 | 66 | 68 |
| BR 52 | 96 | 99 | 120 | 124 | 68 | 70 |

#### Feminino
| Tamanho | Cintura Min | Cintura Max | Quadril Min | Quadril Max | Coxa Min | Coxa Max |
|---------|-------------|-------------|-------------|-------------|----------|----------|
| BR 32 | 58 | 62 | 84 | 88 | 50 | 52 |
| BR 34 | 62 | 66 | 88 | 92 | 52 | 54 |
| BR 36 | 66 | 70 | 92 | 96 | 54 | 56 |
| BR 38 | 70 | 74 | 96 | 100 | 56 | 58 |
| BR 40 | 74 | 78 | 100 | 104 | 58 | 60 |
| BR 42 | 78 | 82 | 104 | 108 | 60 | 62 |
| BR 44 | 82 | 86 | 108 | 112 | 62 | 64 |
| BR 46 | 86 | 90 | 112 | 116 | 64 | 66 |
| BR 48 | 90 | 94 | 116 | 120 | 66 | 68 |

---

### 5.5 Shorts e Bermudas

#### Masculino e Unissex
| Tamanho | Cintura Min | Cintura Max | Quadril Min | Quadril Max | Coxa Min | Coxa Max |
|---------|-------------|-------------|-------------|-------------|----------|----------|
| PP | 72 | 74 | 86 | 88 | 50 | 52 |
| P | 77 | 79 | 91 | 93 | 53 | 55 |
| M | 82 | 84 | 96 | 98 | 56 | 58 |
| G | 85 | 89 | 98 | 103 | 58 | 60 |
| GG | 93 | 100 | 106 | 114 | 62 | 64 |
| XG | 101 | 108 | 115 | 122 | 66 | 68 |

#### Feminino
| Tamanho | Cintura Min | Cintura Max | Quadril Min | Quadril Max | Coxa Min | Coxa Max |
|---------|-------------|-------------|-------------|-------------|----------|----------|
| BR 32 | 58 | 62 | 84 | 88 | 50 | 52 |
| BR 34 | 62 | 66 | 88 | 92 | 52 | 54 |
| BR 36 | 66 | 70 | 92 | 96 | 54 | 56 |
| BR 38 | 70 | 74 | 96 | 100 | 56 | 58 |
| BR 40 | 74 | 78 | 100 | 104 | 58 | 60 |
| BR 42 | 78 | 82 | 104 | 108 | 60 | 62 |
| BR 44 | 82 | 86 | 108 | 112 | 62 | 64 |
| BR 46 | 86 | 90 | 112 | 116 | 64 | 66 |
| BR 48 | 90 | 94 | 116 | 120 | 66 | 68 |

---

### 5.6 Saias

#### Feminino
| Tamanho | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-------------|-------------|-------------|-------------|
| PP | 60 | 64 | 88 | 92 |
| P | 66 | 70 | 94 | 98 |
| M | 74 | 78 | 102 | 106 |
| G | 82 | 86 | 110 | 114 |
| GG | 90 | 94 | 117 | 121 |

#### Unissex
| Tamanho | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-------------|-------------|-------------|-------------|
| PP | 60 | 66 | 86 | 94 |
| P | 64 | 72 | 92 | 100 |
| M | 72 | 80 | 100 | 108 |
| G | 80 | 88 | 108 | 116 |
| GG | 88 | 96 | 115 | 123 |

---

### 5.7 Vestidos

#### Feminino
| Tamanho | Busto Min | Busto Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 78 | 82 | 60 | 64 | 88 | 92 |
| P | 84 | 88 | 66 | 70 | 94 | 98 |
| M | 92 | 96 | 74 | 78 | 102 | 106 |
| G | 100 | 104 | 82 | 86 | 110 | 114 |
| GG | 107 | 111 | 90 | 94 | 117 | 121 |

#### Unissex
| Tamanho | Torax Min | Torax Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 78 | 86 | 60 | 66 | 86 | 94 |
| P | 82 | 92 | 64 | 72 | 92 | 100 |
| M | 90 | 100 | 72 | 80 | 100 | 108 |
| G | 98 | 108 | 80 | 88 | 108 | 116 |
| GG | 104 | 116 | 88 | 96 | 114 | 122 |

---

### 5.8 Macacões

#### Masculino
| Tamanho | Busto Min | Busto Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 80 | 88 | 65 | 73 | 80 | 88 |
| P | 88 | 96 | 73 | 81 | 88 | 96 |
| M | 96 | 104 | 81 | 89 | 96 | 104 |
| G | 104 | 112 | 89 | 97 | 104 | 112 |
| GG | 112 | 124 | 97 | 109 | 112 | 124 |

#### Feminino
| Tamanho | Busto Min | Busto Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 78 | 82 | 60 | 64 | 88 | 92 |
| P | 84 | 88 | 66 | 70 | 94 | 98 |
| M | 92 | 96 | 74 | 78 | 102 | 106 |
| G | 100 | 104 | 82 | 86 | 110 | 114 |
| GG | 107 | 111 | 90 | 94 | 117 | 121 |

---

### 5.9 Calçados

#### Masculino, Feminino e Unissex
| Tamanho | Comprimento do pé Min | Comprimento do pé Max |
|---------|----------------------|----------------------|
| BR 33 | 20.8 | 21.3 |
| BR 34 | 21.4 | 22 |
| BR 35 | 22.1 | 22.7 |
| BR 36 | 22.8 | 23.5 |
| BR 37 | 23.6 | 24.2 |
| BR 38 | 24.3 | 25 |
| BR 39 | 25.1 | 25.7 |
| BR 40 | 25.8 | 26.6 |
| BR 41 | 26.7 | 27.3 |
| BR 42 | 27.4 | 28.2 |
| BR 43 | 28.3 | 29 |
| BR 44 | 29.1 | 30 |
| BR 45 | 30.1 | 30.9 |
| BR 46 | 31 | 31.7 |

---

### 5.10 Praia

#### Feminino
| Tamanho | Busto Min | Busto Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 78 | 82 | 60 | 68 | 84 | 90 |
| P | 82 | 86 | 68 | 76 | 90 | 96 |
| M | 87 | 91 | 76 | 84 | 96 | 104 |
| G | 92 | 96 | 84 | 92 | 104 | 112 |
| GG | 97 | 101 | 92 | 100 | 112 | 120 |

#### Sunga (Subcategoria - Masculino)
| Tamanho | Cintura Min | Cintura Max |
|---------|-------------|-------------|
| P | 76 | 80 |
| M | 84 | 88 |
| G | 92 | 96 |
| GG | 100 | 104 |

---

### 5.11 Íntima e Homewear

#### Masculino e Unissex
| Tamanho | Torax Min | Torax Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 82 | 88 | 70 | 76 | 86 | 92 |
| P | 88 | 94 | 82 | 90 | 98 | 104 |
| M | 94 | 100 | 82 | 90 | 98 | 104 |
| G | 100 | 106 | 90 | 98 | 104 | 110 |
| GG | 106 | 114 | 98 | 106 | 110 | 118 |

#### Feminino
| Tamanho | Busto Min | Busto Max | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-----------|-----------|-------------|-------------|-------------|-------------|
| PP | 78 | 84 | 58 | 64 | 84 | 90 |
| P | 84 | 90 | 66 | 70 | 90 | 96 |
| M | 90 | 96 | 70 | 78 | 96 | 104 |
| G | 100 | 104 | 78 | 86 | 104 | 112 |
| GG | 107 | 112 | 86 | 96 | 112 | 122 |

#### Cueca (Subcategoria - Masculino)
| Tamanho | Cintura Min | Cintura Max |
|---------|-------------|-------------|
| PP | 66 | 71 |
| P | 72 | 78 |
| M | 79 | 86 |
| G | 87 | 94 |
| GG | 95 | 104 |

#### Calcinha (Subcategoria - Feminino)
| Tamanho | Cintura Min | Cintura Max | Quadril Min | Quadril Max |
|---------|-------------|-------------|-------------|-------------|
| PP | 56 | 61 | 82 | 87 |
| P | 62 | 68 | 88 | 93 |
| M | 69 | 76 | 94 | 101 |
| G | 87 | 94 | 102 | 109 |
| GG | 95 | 104 | 110 | 120 |

#### Sutiã (Subcategoria - Feminino)
| Tamanho | Torax Min | Torax Max | Busto Min | Busto Max |
|---------|-----------|-----------|-----------|-----------|
| 36 | 68 | 71 | 80 | 83 |
| 38 | 72 | 75 | 84 | 87 |
| 40 | 76 | 79 | 88 | 91 |
| 42 | 80 | 83 | 92 | 95 |
| 44 | 84 | 87 | 96 | 99 |
| 46 | 88 | 91 | 100 | 105 |
| 48 | 92 | 95 | 106 | 111 |
| 50 | 96 | 100 | 112 | 118 |

---

### 5.12 Meia (Subcategoria de Calçados)

#### Unissex
| Tamanho | Comprimento do pé Min | Comprimento do pé Max |
|---------|----------------------|----------------------|
| BR 33-36 | 20.8 | 23.5 |
| BR 37-39 | 23.6 | 25.7 |
| BR 40-42 | 25.8 | 28.2 |
| BR 43-46 | 28.3 | 31.7 |

---

### 5.13 Bolsas e Acessórios

#### Cintos (Subcategoria - Unissex)
| Tamanho | Cintura Min | Cintura Max |
|---------|-------------|-------------|
| P | 76 | 84 |
| M | 85 | 94 |
| G | 95 | 104 |
| GG | 105 | 114 |

#### Anéis (Subcategoria - Unissex)
| Tamanho | Circunferência do dedo Min | Circunferência do dedo Max |
|---------|---------------------------|---------------------------|
| 8 | 4.8 | 5.0 |
| 10 | 5.0 | 5.2 |
| 12 | 5.2 | 5.2 |
| 14 | 5.4 | 5.6 |
| 16 | 5.6 | 5.8 |
| 18 | 5.8 | 6.0 |
| 20 | 6.0 | 6.2 |
| 22 | 6.2 | 6.4 |
| 24 | 6.4 | 6.6 |
| 26 | 6.6 | 6.8 |
| 28 | 6.8 | 7.0 |

---

> **Nota:** Todos os valores acima são extraídos do banco de dados e serão pré-preenchidos automaticamente. O usuário pode usar o botão "Limpar Tabela" para resetar e preencher manualmente.

---

## 6. Componentes de UI

### 6.1 Estrutura do Componente

```
SizeTableEditor/
├── SizeTableEditor.tsx          # Componente principal
├── SizeTableEditor.css          # Estilos
├── components/
│   ├── TableHeader.tsx          # Cabeçalho com medidas e botão de adicionar
│   ├── SizeRow.tsx              # Linha de tamanho com inputs
│   ├── MeasurementCell.tsx      # Célula com Min/Max
│   ├── MobileCard.tsx           # Visualização mobile (card por medida)
│   └── GenderConflictModal.tsx  # Modal para resolver conflito de gênero
└── hooks/
    └── useSizeTableDefaults.ts  # Hook para carregar defaults
```

### 6.2 Layout Desktop (≥ 768px)

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│ Tamanhos                                    [🗑 Limpar] [+ Adicionar Medida]        │
├─────────┬───────────────────┬───────────────────┬───────────────────┬───────────────┤
│         │      Torax        │   Comprimento     │  Ombro a Ombro    │               │
│ Tamanho ├─────────┬─────────┼─────────┬─────────┼─────────┬─────────┤    Ações      │
│         │   Min   │   Max   │   Min   │   Max   │   Min   │   Max   │               │
├─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼───────────────┤
│   PP    │   80    │   84    │   70    │   72    │   42    │   44    │      🗑       │
├─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼───────────────┤
│   P     │   88    │   92    │   72    │   74    │   44    │   46    │      🗑       │
├─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼─────────┼───────────────┤
│   M     │   96    │  100    │   74    │   76    │   46    │   48    │      🗑       │
├─────────┴─────────┴─────────┴─────────┴─────────┴─────────┴─────────┴───────────────┤
│                              [+ Adicionar Tamanho]                                  │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

### 6.3 Layout Mobile (< 768px)

Cards separados por medida para facilitar rolagem vertical:

```
┌─────────────────────────────────┐
│ [🗑 Limpar Tabela]              │
└─────────────────────────────────┘

┌─────────────────────────────────┐
│ 📏 Torax                    [×] │
├─────────┬─────────┬─────────────┤
│ Tamanho │   Min   │    Max      │
├─────────┼─────────┼─────────────┤
│   PP    │   80    │    84       │
│   P     │   88    │    92       │
│   M     │   96    │   100       │
└─────────┴─────────┴─────────────┘

┌─────────────────────────────────┐
│ 📏 Comprimento              [×] │
├─────────┬─────────┬─────────────┤
│ Tamanho │   Min   │    Max      │
├─────────┼─────────┼─────────────┤
│   PP    │   70    │    72       │
│   P     │   72    │    74       │
│   M     │   74    │    76       │
└─────────┴─────────┴─────────────┘
```

### 6.4 Modal de Conflito de Gênero

Exibido quando o usuário seleciona múltiplos gêneros em categorias com diferença (Calças, Shorts e Bermudas):

```
┌─────────────────────────────────────────────────────────┐
│  ⚠️ Conflito de Gênero                              [×] │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  Você selecionou múltiplos gêneros para a categoria     │
│  "Calças", que possui tabelas diferentes por gênero.    │
│                                                         │
│  Qual padrão deseja usar como base?                     │
│                                                         │
│  ┌─────────────────────────────────────────────────┐   │
│  │ ○ Masculino/Unissex (BR 36 a BR 52)             │   │
│  │ ○ Feminino (BR 32 a BR 48)                      │   │
│  └─────────────────────────────────────────────────┘   │
│                                                         │
│  Nota: Você poderá personalizar a tabela após escolher. │
│                                                         │
│                              [Cancelar] [Confirmar]     │
└─────────────────────────────────────────────────────────┘
```

### 6.5 Interações

1. **Adicionar Tamanho**: Botão no final da tabela, adiciona nova linha vazia
2. **Remover Tamanho**: Ícone de lixeira na última coluna de cada linha
3. **Renomear Tamanho**: Campo editável na primeira coluna
4. **Adicionar Medida**: Botão no cabeçalho, adiciona nova coluna
5. **Remover Medida**: Ícone × no cabeçalho de cada coluna
6. **Renomear Medida**: Campo editável no cabeçalho da coluna
7. **Editar Valor**: Clique direto no campo para editar
8. **Limpar Tabela**: Remove todos os dados e deixa tabela vazia para preenchimento manual

---

## 7. Fluxo de Uso

### 7.1 Ao Criar/Editar um Produto (Seleção de Tabela)

1. Usuário está no passo de tamanhos do wizard de produto
2. Sistema exibe **tabelas existentes do vendedor** compatíveis com a categoria
3. Usuário tem 3 opções:
   - **Usar tabela existente** → Seleciona da lista e continua
   - **Criar nova tabela** → Abre modal de criação
   - **Duplicar tabela** → Copia uma existente como base para nova

### 7.2 Criação de Nova Tabela (Modal)

1. Se veio do produto: categoria/gênero já está selecionado
2. Se criando direto na página de tabelas: usuário pode escolher um template (opcional)
3. **Sistema sugere defaults** baseado na categoria (se aplicável):
   - Tamanhos padrão (PP-XG, BR 32-48, N1-N6, etc.)
   - Medidas padrão (Busto, Cintura, Quadril, etc.)
   - Valores pré-preenchidos
4. Usuário **personaliza livremente**:
   - Pode limpar tudo e começar do zero
   - Pode adicionar/remover tamanhos e medidas
   - Pode alterar qualquer valor
5. Usuário dá um **nome descritivo** para a tabela (ex: "Feminino PP-GG", "Camisas N1-N6")
6. Usuário salva → Tabela fica disponível para reutilização

### 7.3 Edição de Tabela Existente

1. Usuário abre tabela na página de gerenciamento
2. Sistema carrega tamanhos e medidas existentes
3. Usuário modifica conforme necessário
4. Usuário salva
5. **⚠️ Alterações refletem em todos os produtos que usam essa tabela**

### 7.4 Página de Gerenciamento de Tabelas

- Lista todas as tabelas criadas pelo vendedor
- Mostra **quantos produtos** usam cada tabela
- Permite editar, duplicar ou excluir tabelas
- **Não permite excluir** tabela que está em uso por produtos

### 7.5 Fluxograma: Seleção de Tabela no Produto

```
┌─────────────────────────────────┐
│ Usuário no passo de tamanhos    │
│ do wizard de produto            │
└─────────────────┬───────────────┘
                  │
                  ▼
┌─────────────────────────────────┐
│ Vendedor já tem tabelas         │
│ criadas?                        │
└─────────────────┬───────────────┘
                  │
         ┌───────┴───────┐
         │               │
        SIM             NÃO
         │               │
         ▼               ▼
┌─────────────────┐ ┌─────────────────┐
│ Exibir lista de │ │ Exibir botão    │
│ tabelas +       │ │ "Criar primeira │
│ opção criar nova│ │ tabela"         │
└────────┬────────┘ └────────┬────────┘
         │                   │
         ▼                   ▼
┌─────────────────────────────────┐
│ Usuário escolhe:                │
│ • Usar existente                │
│ • Criar nova                    │
│ • Duplicar existente            │
└─────────────────┬───────────────┘
                  │
         ┌───────┴───────┐
         │               │
   EXISTENTE        CRIAR/DUPLICAR
         │               │
         ▼               ▼
┌─────────────────┐ ┌─────────────────┐
│ Associa tabela  │ │ Abre modal com  │
│ ao produto      │ │ defaults        │
│ → Continua      │ │ sugeridos       │
└─────────────────┘ └─────────────────┘
```

### 7.6 Fluxograma: Carregamento de Defaults (Modal de Criação)

```
┌─────────────────────────────────┐
│ Modal de criação aberto         │
│ (com categoria do produto)      │
└─────────────────┬───────────────┘
                  │
                  ▼
┌─────────────────────────────────┐
│ Subcategoria específica         │
│ tem defaults mapeados?          │
└─────────────────┬───────────────┘
                  │
         ┌───────┴───────┐
         │               │
        SIM             NÃO
         │               │
         ▼               ▼
┌─────────────────┐ ┌─────────────────┐
│ Usar defaults   │ │ Categoria tem   │
│ da subcategoria │ │ diferença por   │
└─────────────────┘ │ gênero?         │
                    └────────┬────────┘
                             │
                    ┌────────┴────────┐
                    │                 │
                   SIM               NÃO
                    │                 │
                    ▼                 ▼
         ┌─────────────────┐ ┌─────────────────┐
         │ Múltiplos       │ │ Usar defaults   │
         │ gêneros no      │ │ da categoria    │
         │ produto?        │ └─────────────────┘
         └────────┬────────┘
                  │
         ┌───────┴───────┐
        SIM             NÃO
         │               │
         ▼               ▼
┌─────────────────┐ ┌─────────────────┐
│ Exibir modal    │ │ Usar defaults   │
│ de escolha      │ │ do gênero       │
│ de padrão       │ │ selecionado     │
└─────────────────┘ └─────────────────┘
```

---

## 8. Validações

### 8.1 Validações em Tempo Real
- Min ≤ Max (destacar em vermelho se violado)
- Valores entre 0 e 300
- Nome de tamanho não vazio
- Nomes de tamanho únicos

### 8.2 Validações ao Salvar
- Pelo menos um tamanho definido
- Todos os tamanhos têm nome
- Nenhum nome duplicado
- Min ≤ Max em todas as células preenchidas

### 8.3 Feedback Visual
```css
/* Campo com erro */
.measurement-input--error {
  border-color: #dc2626;
  background-color: #fef2f2;
}

/* Tooltip de erro */
.measurement-input--error::after {
  content: "Min deve ser ≤ Max";
  /* ... posicionamento ... */
}
```

---

## 9. Arquitetura Técnica Otimizada

### 9.1 Estrutura de Pastas (Clean Architecture)

```
src/
├── lib/
│   └── size-tables/
│       ├── index.ts                    # Re-exports
│       ├── types.ts                    # Interfaces e tipos
│       ├── constants.ts                # Constantes (medidas conhecidas)
│       ├── defaults/
│       │   ├── index.ts                # Export centralizado
│       │   ├── categories.ts           # Defaults por categoria
│       │   ├── subcategories.ts        # Defaults por subcategoria
│       │   └── values.ts               # Valores pré-preenchidos
│       └── utils/
│           ├── converters.ts           # Conversão entre formatos
│           ├── validators.ts           # Funções de validação
│           └── helpers.ts              # Funções auxiliares
│
├── hooks/
│   └── size-tables/
│       ├── useSizeTableEditor.ts       # Hook principal do editor
│       ├── useSizeTableDefaults.ts     # Hook para carregar defaults
│       └── useSizeTableValidation.ts   # Hook para validações
│
└── components/
    └── size-tables/
        ├── SizeTableEditor/
        │   ├── index.ts
        │   ├── SizeTableEditor.tsx     # Componente principal (container)
        │   ├── SizeTableEditor.module.css
        │   ├── components/
        │   │   ├── TableView.tsx       # Visualização desktop
        │   │   ├── CardView.tsx        # Visualização mobile
        │   │   ├── SizeRow.tsx         # Linha de tamanho
        │   │   ├── MeasurementCell.tsx # Célula Min/Max
        │   │   ├── TableHeader.tsx     # Cabeçalho com medidas
        │   │   └── TableActions.tsx    # Botões de ação
        │   └── hooks/
        │       └── useTableResponsive.ts
        │
        ├── GenderConflictModal/
        │   ├── index.ts
        │   └── GenderConflictModal.tsx
        │
        └── SizeTableSelector/          # Seletor de tabelas no produto
            ├── index.ts
            ├── SizeTableSelector.tsx
            └── SizeTableCard.tsx
```

### 9.2 Interfaces TypeScript Completas

```typescript
// src/lib/size-tables/types.ts

// ============================================
// TIPOS BASE
// ============================================

export type Gender = 'MASCULINO' | 'FEMININO' | 'UNISSEX';

export type MeasurementKey = 
  | 'bust' | 'waist' | 'hips' | 'length' | 'sleeve' 
  | 'shoulder' | 'thigh' | 'neck' | 'finger' | 'foot';

// ============================================
// ESTRUTURA DO EDITOR (Estado Interno)
// ============================================

export interface MeasurementColumn {
  id: string;                          // nanoid() para identificação
  name: string;                        // Nome display: "Torax", "Cintura"
  key?: MeasurementKey;                // Chave para conversão: "bust", "waist"
}

export interface MeasurementValue {
  min?: number;
  max?: number;
}

export interface SizeRow {
  id: string;                          // nanoid() para identificação
  name: string;                        // Nome do tamanho: "PP", "M", "BR 36"
  measurements: Record<string, MeasurementValue>; // columnId → valores
}

export interface SizeTableEditorState {
  columns: MeasurementColumn[];
  rows: SizeRow[];
}

// ============================================
// ESTRUTURA DO BANCO (Formato de Persistência)
// ============================================

export interface SizeData {
  size: string;
  measurements: string;               // String legada
  bust_min?: number;
  bust_max?: number;
  waist_min?: number;
  waist_max?: number;
  hips_min?: number;
  hips_max?: number;
  length_min?: number;
  length_max?: number;
  sleeve_min?: number;
  sleeve_max?: number;
  // Campos extras para medidas não estruturadas
  extra_measurements?: Record<string, MeasurementValue>;
}

// ============================================
// DEFAULTS
// ============================================

export interface CategoryDefaults {
  categoryId: string;
  categoryName: string;
  genders: {
    [key in Gender]?: {
      sizes: string[];
      measurements: string[];
      values: Record<string, Record<string, MeasurementValue>>;
    };
  };
}

export interface SubcategoryDefaults {
  subcategoryId: string;
  subcategoryName: string;
  parentCategoryId: string;
  gender: Gender;
  sizes: string[];
  measurements: string[];
  values: Record<string, Record<string, MeasurementValue>>;
}

// ============================================
// VALIDAÇÃO
// ============================================

export interface ValidationError {
  rowId?: string;
  columnId?: string;
  field: 'size' | 'min' | 'max' | 'general';
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}
```

### 9.3 Hook Principal do Editor

```typescript
// src/hooks/size-tables/useSizeTableEditor.ts

import { useReducer, useCallback, useMemo } from 'react';
import { nanoid } from 'nanoid';
import type { 
  SizeTableEditorState, 
  SizeRow, 
  MeasurementColumn,
  MeasurementValue 
} from '@/lib/size-tables/types';

type Action =
  | { type: 'SET_STATE'; payload: SizeTableEditorState }
  | { type: 'ADD_ROW'; payload?: Partial<SizeRow> }
  | { type: 'REMOVE_ROW'; payload: string }
  | { type: 'UPDATE_ROW_NAME'; payload: { rowId: string; name: string } }
  | { type: 'ADD_COLUMN'; payload?: Partial<MeasurementColumn> }
  | { type: 'REMOVE_COLUMN'; payload: string }
  | { type: 'UPDATE_COLUMN_NAME'; payload: { columnId: string; name: string } }
  | { type: 'UPDATE_MEASUREMENT'; payload: { rowId: string; columnId: string; value: MeasurementValue } }
  | { type: 'CLEAR_ALL' };

function reducer(state: SizeTableEditorState, action: Action): SizeTableEditorState {
  switch (action.type) {
    case 'SET_STATE':
      return action.payload;
    
    case 'ADD_ROW':
      return {
        ...state,
        rows: [...state.rows, {
          id: nanoid(),
          name: '',
          measurements: {},
          ...action.payload,
        }],
      };
    
    case 'REMOVE_ROW':
      return {
        ...state,
        rows: state.rows.filter(r => r.id !== action.payload),
      };
    
    case 'UPDATE_ROW_NAME':
      return {
        ...state,
        rows: state.rows.map(r =>
          r.id === action.payload.rowId
            ? { ...r, name: action.payload.name }
            : r
        ),
      };
    
    case 'ADD_COLUMN':
      return {
        ...state,
        columns: [...state.columns, {
          id: nanoid(),
          name: '',
          ...action.payload,
        }],
      };
    
    case 'REMOVE_COLUMN':
      return {
        ...state,
        columns: state.columns.filter(c => c.id !== action.payload),
        rows: state.rows.map(r => {
          const { [action.payload]: _, ...rest } = r.measurements;
          return { ...r, measurements: rest };
        }),
      };
    
    case 'UPDATE_COLUMN_NAME':
      return {
        ...state,
        columns: state.columns.map(c =>
          c.id === action.payload.columnId
            ? { ...c, name: action.payload.name }
            : c
        ),
      };
    
    case 'UPDATE_MEASUREMENT':
      return {
        ...state,
        rows: state.rows.map(r =>
          r.id === action.payload.rowId
            ? {
                ...r,
                measurements: {
                  ...r.measurements,
                  [action.payload.columnId]: action.payload.value,
                },
              }
            : r
        ),
      };
    
    case 'CLEAR_ALL':
      return { columns: [], rows: [] };
    
    default:
      return state;
  }
}

export function useSizeTableEditor(initialState?: SizeTableEditorState) {
  const [state, dispatch] = useReducer(reducer, initialState ?? { columns: [], rows: [] });

  // Actions
  const setState = useCallback((newState: SizeTableEditorState) => {
    dispatch({ type: 'SET_STATE', payload: newState });
  }, []);

  const addRow = useCallback((row?: Partial<SizeRow>) => {
    dispatch({ type: 'ADD_ROW', payload: row });
  }, []);

  const removeRow = useCallback((rowId: string) => {
    dispatch({ type: 'REMOVE_ROW', payload: rowId });
  }, []);

  const updateRowName = useCallback((rowId: string, name: string) => {
    dispatch({ type: 'UPDATE_ROW_NAME', payload: { rowId, name } });
  }, []);

  const addColumn = useCallback((column?: Partial<MeasurementColumn>) => {
    dispatch({ type: 'ADD_COLUMN', payload: column });
  }, []);

  const removeColumn = useCallback((columnId: string) => {
    dispatch({ type: 'REMOVE_COLUMN', payload: columnId });
  }, []);

  const updateColumnName = useCallback((columnId: string, name: string) => {
    dispatch({ type: 'UPDATE_COLUMN_NAME', payload: { columnId, name } });
  }, []);

  const updateMeasurement = useCallback((
    rowId: string, 
    columnId: string, 
    value: MeasurementValue
  ) => {
    dispatch({ type: 'UPDATE_MEASUREMENT', payload: { rowId, columnId, value } });
  }, []);

  const clearAll = useCallback(() => {
    dispatch({ type: 'CLEAR_ALL' });
  }, []);

  // Computed
  const isEmpty = useMemo(() => 
    state.rows.length === 0 && state.columns.length === 0,
    [state.rows.length, state.columns.length]
  );

  return {
    state,
    actions: {
      setState,
      addRow,
      removeRow,
      updateRowName,
      addColumn,
      removeColumn,
      updateColumnName,
      updateMeasurement,
      clearAll,
    },
    computed: {
      isEmpty,
    },
  };
}
```

### 9.4 Boas Práticas Aplicadas

| Prática | Implementação |
|---------|---------------|
| **Single Responsibility** | Cada componente/hook tem uma única responsabilidade |
| **Imutabilidade** | Reducer retorna novos objetos, nunca muta |
| **Type Safety** | TypeScript estrito em todas as interfaces |
| **Memoização** | `useMemo`/`useCallback` para evitar re-renders |
| **Separação de Concerns** | Lógica no hook, apresentação no componente |
| **Composição** | Componentes pequenos e compostos |
| **Debounce** | Em inputs numéricos para evitar spam |
| **Acessibilidade** | ARIA labels, navegação por teclado |

---

## 10. Plano de Implementação Detalhado

### PASSO 1: Fundação (Preparação)
**Objetivo:** Criar a base de tipos, constantes e utilitários

```
Arquivos a criar:
├── src/lib/size-tables/types.ts
├── src/lib/size-tables/constants.ts
├── src/lib/size-tables/utils/converters.ts
├── src/lib/size-tables/utils/validators.ts
└── src/lib/size-tables/index.ts
```

**Tarefas:**
- [ ] 1.1 Criar arquivo `types.ts` com todas as interfaces TypeScript
- [ ] 1.2 Criar arquivo `constants.ts` com mapeamento de medidas conhecidas
- [ ] 1.3 Criar `converters.ts` com funções para converter entre formatos (editor ↔ banco)
- [ ] 1.4 Criar `validators.ts` com funções de validação puras
- [ ] 1.5 Criar `index.ts` com re-exports

**Critério de sucesso:** Todos os tipos compilam sem erros, funções de conversão testáveis

---

### PASSO 2: Dados de Defaults
**Objetivo:** Criar estrutura de dados com todos os defaults do banco

```
Arquivos a criar:
├── src/lib/size-tables/defaults/categories.ts
├── src/lib/size-tables/defaults/subcategories.ts
├── src/lib/size-tables/defaults/values.ts
└── src/lib/size-tables/defaults/index.ts
```

**Tarefas:**
- [ ] 2.1 Criar `categories.ts` com lista de categorias e seus defaults por gênero
- [ ] 2.2 Criar `subcategories.ts` com lista de subcategorias específicas
- [ ] 2.3 Criar `values.ts` com todos os valores pré-preenchidos (seção 5 deste documento)
- [ ] 2.4 Criar funções helper: `getDefaultsForCategory()`, `getDefaultsForSubcategory()`
- [ ] 2.5 Criar função `hasGenderConflict()` para detectar conflitos

**Critério de sucesso:** Conseguir obter defaults corretos para qualquer combinação categoria/subcategoria/gênero

---

### PASSO 3: Hooks Core
**Objetivo:** Criar os hooks que gerenciam estado e lógica

```
Arquivos a criar:
├── src/hooks/size-tables/useSizeTableEditor.ts
├── src/hooks/size-tables/useSizeTableDefaults.ts
├── src/hooks/size-tables/useSizeTableValidation.ts
└── src/hooks/size-tables/index.ts
```

**Tarefas:**
- [ ] 3.1 Criar `useSizeTableEditor.ts` com reducer e actions (conforme seção 9.3)
- [ ] 3.2 Criar `useSizeTableDefaults.ts` para carregar defaults baseado em categoria/gênero
- [ ] 3.3 Criar `useSizeTableValidation.ts` para validação em tempo real
- [ ] 3.4 Testar hooks isoladamente (pode usar console.log temporário)

**Critério de sucesso:** Hooks funcionam corretamente com estado controlado

---

### PASSO 4: Componentes Atômicos
**Objetivo:** Criar componentes pequenos e reutilizáveis

```
Arquivos a criar:
├── src/components/size-tables/SizeTableEditor/components/MeasurementCell.tsx
├── src/components/size-tables/SizeTableEditor/components/SizeRow.tsx
├── src/components/size-tables/SizeTableEditor/components/TableHeader.tsx
└── src/components/size-tables/SizeTableEditor/components/TableActions.tsx
```

**Tarefas:**
- [ ] 4.1 Criar `MeasurementCell.tsx` - célula com inputs Min/Max
- [ ] 4.2 Criar `SizeRow.tsx` - linha com nome do tamanho + células
- [ ] 4.3 Criar `TableHeader.tsx` - cabeçalho com nomes das medidas editáveis
- [ ] 4.4 Criar `TableActions.tsx` - botões Adicionar/Limpar/etc
- [ ] 4.5 Adicionar estilos básicos para cada componente

**Critério de sucesso:** Componentes renderizam corretamente com props mock

---

### PASSO 5: Componente Principal (Desktop)
**Objetivo:** Montar o editor completo para desktop

```
Arquivos a criar:
├── src/components/size-tables/SizeTableEditor/SizeTableEditor.tsx
├── src/components/size-tables/SizeTableEditor/components/TableView.tsx
├── src/components/size-tables/SizeTableEditor/SizeTableEditor.module.css
└── src/components/size-tables/SizeTableEditor/index.ts
```

**Tarefas:**
- [ ] 5.1 Criar `TableView.tsx` - composição dos componentes atômicos em tabela
- [ ] 5.2 Criar `SizeTableEditor.tsx` - container que usa o hook e passa props
- [ ] 5.3 Implementar funcionalidades: adicionar/remover linha/coluna
- [ ] 5.4 Implementar edição inline de nomes (tamanho e medida)
- [ ] 5.5 Implementar botão "Limpar Tabela"
- [ ] 5.6 Adicionar estilos CSS completos

**Critério de sucesso:** Editor funciona para criar/editar tabela no desktop

---

### PASSO 6: Integração com Modal Existente
**Objetivo:** Substituir a seção atual de tamanhos pelo novo editor

```
Arquivos a modificar:
└── src/components/product-wizard/CreateSizeTableModal/CreateSizeTableModal.tsx
```

**Tarefas:**
- [ ] 6.1 Importar `SizeTableEditor` no modal existente
- [ ] 6.2 Substituir seção de tamanhos atual pelo novo componente
- [ ] 6.3 Conectar estado do editor com o estado do modal (conversão)
- [ ] 6.4 Garantir que dados são salvos corretamente no formato `SizeData[]`
- [ ] 6.5 Testar criação e edição de tabelas

**Critério de sucesso:** Modal funciona com o novo editor, dados salvam corretamente

---

### PASSO 7: Defaults e Auto-preenchimento
**Objetivo:** Implementar carregamento automático de defaults

**Tarefas:**
- [ ] 7.1 Integrar `useSizeTableDefaults` no modal
- [ ] 7.2 Detectar categoria/subcategoria selecionada e carregar defaults
- [ ] 7.3 Pré-preencher tabela automaticamente quando categoria mudar
- [ ] 7.4 Criar `GenderConflictModal.tsx` para conflitos de gênero
- [ ] 7.5 Testar todos os cenários de defaults (ver seção 5)

**Critério de sucesso:** Defaults carregam corretamente para todas as categorias/subcategorias

---

### PASSO 8: Responsividade (Mobile)
**Objetivo:** Criar visualização adaptada para mobile

```
Arquivos a criar:
├── src/components/size-tables/SizeTableEditor/components/CardView.tsx
└── src/components/size-tables/SizeTableEditor/hooks/useTableResponsive.ts
```

**Tarefas:**
- [ ] 8.1 Criar `useTableResponsive.ts` para detectar breakpoint
- [ ] 8.2 Criar `CardView.tsx` - visualização em cards por medida
- [ ] 8.3 Modificar `SizeTableEditor.tsx` para alternar entre TableView e CardView
- [ ] 8.4 Testar em diferentes tamanhos de tela
- [ ] 8.5 Ajustar estilos para touch (botões maiores, etc)

**Critério de sucesso:** Editor funciona bem em mobile e desktop

---

### PASSO 9: Validações e Feedback
**Objetivo:** Implementar validações completas com feedback visual

**Tarefas:**
- [ ] 9.1 Integrar `useSizeTableValidation` no editor
- [ ] 9.2 Validar em tempo real: Min ≤ Max, valores entre 0-300
- [ ] 9.3 Validar ao salvar: nome não vazio, sem duplicados
- [ ] 9.4 Adicionar estilos de erro (borda vermelha, tooltip)
- [ ] 9.5 Bloquear salvamento se houver erros

**Critério de sucesso:** Validações funcionam e feedback visual é claro

---

### PASSO 10: Polish e Testes Finais
**Objetivo:** Refinar UX e garantir qualidade

**Tarefas:**
- [ ] 10.1 Adicionar debounce nos inputs numéricos (300ms)
- [ ] 10.2 Implementar navegação por Tab entre campos
- [ ] 10.3 Adicionar ARIA labels para acessibilidade
- [ ] 10.4 Testar todos os cenários manualmente:
  - Criar tabela do zero
  - Usar defaults de categoria
  - Usar defaults de subcategoria específica
  - Conflito de gênero
  - Editar tabela existente
  - Mobile e desktop
- [ ] 10.5 Corrigir bugs encontrados
- [ ] 10.6 Otimizar performance se necessário

**Critério de sucesso:** Feature completa, sem bugs, boa UX

---

## 11. Checklist de Qualidade

### Antes de Cada Passo
- [ ] Entendi o objetivo do passo
- [ ] Sei quais arquivos criar/modificar
- [ ] Tenho as dependências necessárias

### Após Cada Passo
- [ ] Código compila sem erros TypeScript
- [ ] Sem warnings no console
- [ ] Funcionalidade testada manualmente
- [ ] Código está organizado e legível

### Antes de Finalizar
- [ ] Todos os cenários testados
- [ ] Performance aceitável
- [ ] Responsivo (mobile/desktop)
- [ ] Acessibilidade básica
- [ ] Código sem console.log de debug

---

## 12. Resumo das Decisões

| Decisão | Resolução |
|---------|-----------|
| **Tabelas reutilizáveis** | ✅ Uma tabela pode ser usada em múltiplos produtos |
| Criar tabela por produto? | ❌ Não - vendedor seleciona/cria tabela independente |
| Valores pré-preenchidos | ✅ Sim, como sugestão inicial (com botão para limpar) |
| Conflito de gênero | ✅ Modal de escolha para o usuário decidir |
| Prioridade de defaults | ✅ Subcategoria > Categoria |
| Subcategorias específicas | ✅ Camisas, Blusas, Camisa de Time, Sunga, Cueca, Calcinha, Sutiã, Meia, Cintos, Anéis |
| Categorias com diferença por gênero | ✅ Camisetas, Casacos, Calças, Shorts, Saias, Vestidos, Macacões, Íntima, Praia |
| Exclusão de tabela em uso | ❌ Não permitido - proteger integridade dos produtos |

---

## 13. Cronograma de Implementação

| Passo | Descrição | Dependências | Complexidade |
|-------|-----------|--------------|--------------|
| **1** | Fundação: tipos, constantes e utilitários | - | Baixa |
| **2** | Dados de defaults (todas as tabelas) | Passo 1 | Média |
| **3** | Hooks core (editor, defaults, validação) | Passos 1-2 | Alta |
| **4** | Componentes atômicos (célula, linha, header) | Passo 1 | Média |
| **5** | Componente principal (desktop) | Passos 3-4 | Alta |
| **6** | Integração com modal existente | Passo 5 | Média |
| **7** | Defaults e auto-preenchimento | Passos 2-6 | Alta |
| **8** | Responsividade (mobile) | Passo 5 | Média |
| **9** | Validações e feedback visual | Passo 6 | Média |
| **10** | Polish e testes finais | Passos 1-9 | Baixa |

### Ordem de Execução Recomendada

```
FASE 1: FUNDAÇÃO (Passos 1-2)
├── Passo 1: Tipos e utilitários
└── Passo 2: Dados de defaults
    
FASE 2: LÓGICA (Passo 3)
└── Passo 3: Hooks core

FASE 3: UI BÁSICA (Passos 4-6)
├── Passo 4: Componentes atômicos
├── Passo 5: Editor desktop
└── Passo 6: Integração modal

FASE 4: FUNCIONALIDADES AVANÇADAS (Passos 7-9)
├── Passo 7: Auto-preenchimento
├── Passo 8: Mobile
└── Passo 9: Validações

FASE 5: FINALIZAÇÃO (Passo 10)
└── Passo 10: Polish e testes
```

### Pontos de Verificação (Milestones)

| Milestone | Após Passo | Verificação |
|-----------|------------|-------------|
| **M1** | 3 | Hooks funcionam isoladamente |
| **M2** | 6 | Editor funciona no modal (sem defaults) |
| **M3** | 7 | Defaults carregam corretamente |
| **M4** | 9 | Feature completa e validada |
| **M5** | 10 | Pronto para produção |

---

## 14. Riscos e Mitigações

| Risco | Probabilidade | Impacto | Mitigação |
|-------|---------------|---------|-----------|
| Dados de defaults incorretos | Média | Alto | Validar contra banco de dados |
| Performance com muitas linhas | Baixa | Médio | Virtualização se necessário |
| Conflitos com código existente | Média | Médio | Manter compatibilidade com `SizeData[]` |
| UX confusa para vendedor | Baixa | Alto | Testar com usuários reais |

---

## 15. Métricas de Sucesso

- [ ] Vendedor consegue criar tabela em menos de 2 minutos
- [ ] Defaults carregam em menos de 500ms
- [ ] Zero erros de TypeScript
- [ ] Funciona em Chrome, Firefox, Safari, Edge
- [ ] Responsivo de 320px a 1920px
- [ ] Tabelas existentes continuam funcionando (retrocompatibilidade)

---

*Documento criado em: Janeiro 2025*
*Última atualização: Janeiro 2025*
