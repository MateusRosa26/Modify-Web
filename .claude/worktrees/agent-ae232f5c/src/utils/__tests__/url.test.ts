import { describe, it, expect } from 'vitest'
import {
  slugify,
  generateShortId,
  isValidSlugSegment,
  isProductSlug,
  extractShortId,
  genderToSlug,
  slugToGender,
  isReservedSlug,
  buildProductUrl,
  buildStoreUrl,
  buildCategoryUrl,
  buildStoreCategoryUrl,
  GENDER_SLUGS,
  RESERVED_SLUGS,
} from '../url'

// ---------------------------------------------------------------------------
// slugify
// ---------------------------------------------------------------------------
describe('slugify', () => {
  it('converte texto simples para minúsculo com hífens', () => {
    expect(slugify('Camiseta Básica')).toBe('camiseta-basica')
  })

  it('remove acentos', () => {
    expect(slugify('Tênis de Corrida')).toBe('tenis-de-corrida')
  })

  it('remove acentos compostos e cedilha', () => {
    expect(slugify('Calção & Regão')).toBe('calcao-regao')
  })

  it('substitui caracteres especiais por hífens', () => {
    expect(slugify('Hello, World! (test)')).toBe('hello-world-test')
  })

  it('remove hífens duplicados', () => {
    expect(slugify('one  --  two')).toBe('one-two')
  })

  it('remove hífens no início e no fim', () => {
    expect(slugify('  hello world  ')).toBe('hello-world')
  })

  it('trata entrada vazia', () => {
    expect(slugify('')).toBe('')
  })

  it('trata apenas espaços', () => {
    expect(slugify('   ')).toBe('')
  })

  it('preserva números', () => {
    expect(slugify('Camiseta 2024')).toBe('camiseta-2024')
  })

  it('converte ç para c', () => {
    expect(slugify('Calça')).toBe('calca')
  })
})

// ---------------------------------------------------------------------------
// generateShortId
// ---------------------------------------------------------------------------
describe('generateShortId', () => {
  const uuid = '550e8400-e29b-41d4-a716-446655440000'

  it('retorna string de exatamente 8 caracteres', async () => {
    const id = await generateShortId(uuid)
    expect(id).toHaveLength(8)
  })

  it('retorna apenas caracteres hexadecimais minúsculos', async () => {
    const id = await generateShortId(uuid)
    expect(id).toMatch(/^[a-f0-9]{8}$/)
  })

  it('é determinístico — mesmo UUID sempre gera mesmo resultado', async () => {
    const id1 = await generateShortId(uuid)
    const id2 = await generateShortId(uuid)
    expect(id1).toBe(id2)
  })

  it('UUIDs diferentes geram IDs diferentes', async () => {
    const other = '6ba7b810-9dad-11d1-80b4-00c04fd430c8'
    const id1 = await generateShortId(uuid)
    const id2 = await generateShortId(other)
    expect(id1).not.toBe(id2)
  })
})

// ---------------------------------------------------------------------------
// isValidSlugSegment
// ---------------------------------------------------------------------------
describe('isValidSlugSegment', () => {
  it('aceita slug simples em minúsculo', () => {
    expect(isValidSlugSegment('camiseta')).toBe(true)
  })

  it('aceita slug com hífen', () => {
    expect(isValidSlugSegment('camiseta-basica')).toBe(true)
  })

  it('aceita slug com números', () => {
    expect(isValidSlugSegment('camiseta-2024')).toBe(true)
  })

  it('aceita múltiplos segmentos separados por hífen', () => {
    expect(isValidSlugSegment('moda-feminina-casual')).toBe(true)
  })

  it('rejeita string vazia', () => {
    expect(isValidSlugSegment('')).toBe(false)
  })

  it('rejeita letras maiúsculas', () => {
    expect(isValidSlugSegment('Camiseta')).toBe(false)
  })

  it('rejeita caracteres especiais', () => {
    expect(isValidSlugSegment('camiseta!')).toBe(false)
  })

  it('rejeita hífen no início', () => {
    expect(isValidSlugSegment('-camiseta')).toBe(false)
  })

  it('rejeita hífen no fim', () => {
    expect(isValidSlugSegment('camiseta-')).toBe(false)
  })

  it('rejeita hífens consecutivos', () => {
    expect(isValidSlugSegment('camiseta--basica')).toBe(false)
  })

  it('rejeita path traversal', () => {
    expect(isValidSlugSegment('../etc')).toBe(false)
  })

  it('rejeita espaços', () => {
    expect(isValidSlugSegment('camiseta basica')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// isProductSlug
// ---------------------------------------------------------------------------
describe('isProductSlug', () => {
  it('detecta slug com short ID de 8 chars hex no final', () => {
    expect(isProductSlug('camiseta-basica-a1b2c3d4')).toBe(true)
  })

  it('detecta slug com short ID apenas números', () => {
    expect(isProductSlug('tenis-corrida-12345678')).toBe(true)
  })

  it('rejeita slug sem short ID', () => {
    expect(isProductSlug('camiseta-basica')).toBe(false)
  })

  it('rejeita short ID com menos de 8 chars', () => {
    expect(isProductSlug('camiseta-a1b2c3')).toBe(false)
  })

  it('rejeita short ID com mais de 8 chars', () => {
    expect(isProductSlug('camiseta-a1b2c3d4e5')).toBe(false)
  })

  it('rejeita string que é apenas o short ID sem prefixo', () => {
    expect(isProductSlug('a1b2c3d4')).toBe(false)
  })

  it('rejeita short ID com letras fora do intervalo hex', () => {
    expect(isProductSlug('camiseta-g1h2i3j4')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// extractShortId
// ---------------------------------------------------------------------------
describe('extractShortId', () => {
  it('extrai short ID de um product slug válido', () => {
    expect(extractShortId('camiseta-basica-a1b2c3d4')).toBe('a1b2c3d4')
  })

  it('extrai short ID quando o nome do produto tem múltiplas palavras', () => {
    expect(extractShortId('camiseta-polo-masculina-ff00aa11')).toBe('ff00aa11')
  })

  it('retorna null para slug sem short ID', () => {
    expect(extractShortId('camiseta-basica')).toBeNull()
  })

  it('retorna null para string vazia', () => {
    expect(extractShortId('')).toBeNull()
  })

  it('retorna null para short ID sozinho sem prefixo', () => {
    expect(extractShortId('a1b2c3d4')).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// genderToSlug / slugToGender
// ---------------------------------------------------------------------------
describe('genderToSlug', () => {
  it('converte FEMININO', () => {
    expect(genderToSlug('FEMININO')).toBe('moda-feminina')
  })

  it('converte MASCULINO', () => {
    expect(genderToSlug('MASCULINO')).toBe('moda-masculina')
  })

  it('converte UNISEX para slug neutro', () => {
    expect(genderToSlug('UNISEX')).toBe('moda')
  })
})

describe('slugToGender', () => {
  it('converte moda-feminina para FEMININO', () => {
    expect(slugToGender('moda-feminina')).toBe('FEMININO')
  })

  it('converte moda-masculina para MASCULINO', () => {
    expect(slugToGender('moda-masculina')).toBe('MASCULINO')
  })

  it('converte moda-unisex para UNISEX', () => {
    expect(slugToGender('moda-unisex')).toBe('UNISEX')
  })

  it('retorna null para slug inválido', () => {
    expect(slugToGender('invalido')).toBeNull()
  })

  it('retorna null para string vazia', () => {
    expect(slugToGender('')).toBeNull()
  })
})

// ---------------------------------------------------------------------------
// buildProductUrl
// ---------------------------------------------------------------------------
describe('buildProductUrl', () => {
  it('monta URL completa de produto', () => {
    expect(
      buildProductUrl('moda-feminina', 'roupas', 'camisetas', 'camiseta-polo', 'a1b2c3d4')
    ).toBe('/moda-feminina/roupas/camisetas/camiseta-polo-a1b2c3d4')
  })
})

// ---------------------------------------------------------------------------
// buildStoreUrl
// ---------------------------------------------------------------------------
describe('buildStoreUrl', () => {
  it('monta URL de loja', () => {
    expect(buildStoreUrl('minha-loja')).toBe('/loja/minha-loja')
  })
})

// ---------------------------------------------------------------------------
// buildCategoryUrl
// ---------------------------------------------------------------------------
describe('buildCategoryUrl', () => {
  it('monta URL de categoria sem subcategoria', () => {
    expect(buildCategoryUrl('moda-feminina', 'roupas')).toBe('/moda-feminina/roupas')
  })

  it('monta URL de categoria com subcategoria', () => {
    expect(buildCategoryUrl('moda-feminina', 'roupas', 'camisetas')).toBe(
      '/moda-feminina/roupas/camisetas'
    )
  })
})

// ---------------------------------------------------------------------------
// buildStoreCategoryUrl
// ---------------------------------------------------------------------------
describe('buildStoreCategoryUrl', () => {
  it('monta URL de categoria de loja sem subcategoria', () => {
    expect(buildStoreCategoryUrl('minha-loja', 'roupas')).toBe('/loja/minha-loja/roupas')
  })

  it('monta URL de categoria de loja com subcategoria', () => {
    expect(buildStoreCategoryUrl('minha-loja', 'roupas', 'camisetas')).toBe(
      '/loja/minha-loja/roupas/camisetas'
    )
  })
})

// ---------------------------------------------------------------------------
// RESERVED_SLUGS
// ---------------------------------------------------------------------------
describe('RESERVED_SLUGS', () => {
  it('contém admin', () => {
    expect(RESERVED_SLUGS).toContain('admin')
  })

  it('contém loja', () => {
    expect(RESERVED_SLUGS).toContain('loja')
  })

  it('contém moda-feminina', () => {
    expect(RESERVED_SLUGS).toContain('moda-feminina')
  })

  it('contém moda-masculina', () => {
    expect(RESERVED_SLUGS).toContain('moda-masculina')
  })

  it('contém moda-unisex', () => {
    expect(RESERVED_SLUGS).toContain('moda-unisex')
  })

  it('contém entrar', () => {
    expect(RESERVED_SLUGS).toContain('entrar')
  })
})

// ---------------------------------------------------------------------------
// isReservedSlug
// ---------------------------------------------------------------------------
describe('isReservedSlug', () => {
  it('retorna true para slug reservado (admin)', () => {
    expect(isReservedSlug('admin')).toBe(true)
  })

  it('retorna true para slug reservado (moda-feminina)', () => {
    expect(isReservedSlug('moda-feminina')).toBe(true)
  })

  it('retorna true para loja', () => {
    expect(isReservedSlug('loja')).toBe(true)
  })

  it('retorna false para slug não reservado', () => {
    expect(isReservedSlug('minha-loja-incrivel')).toBe(false)
  })

  it('retorna false para string vazia', () => {
    expect(isReservedSlug('')).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// GENDER_SLUGS
// ---------------------------------------------------------------------------
describe('GENDER_SLUGS', () => {
  it('contém os 3 slugs de gênero', () => {
    expect(GENDER_SLUGS).toContain('moda-feminina')
    expect(GENDER_SLUGS).toContain('moda-masculina')
    expect(GENDER_SLUGS).not.toContain('moda-unisex')
  })

  it('tem exatamente 3 entradas (moda neutro, feminina, masculina)', () => {
    expect(GENDER_SLUGS).toHaveLength(3)
    expect(GENDER_SLUGS).toContain('moda')
    expect(GENDER_SLUGS).toContain('moda-feminina')
    expect(GENDER_SLUGS).toContain('moda-masculina')
  })
})
