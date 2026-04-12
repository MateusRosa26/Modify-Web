/**
 * Utilitários de URL para o marketplace Modify.
 *
 * Fornece funções para slugify, geração de short IDs determinísticos via
 * SHA-256, validação de segmentos, mapeamento de gênero e builders de URL.
 */

// ---------------------------------------------------------------------------
// Constantes exportadas
// ---------------------------------------------------------------------------

export const RESERVED_SLUGS = [
  'admin', 'vendedor', 'minha-conta', 'lojas', 'loja',
  'busca', 'blog', 'sobre', 'faq', 'contato', 'entrar',
  'cadastro', 'vender', 'finalizar-compra', 'pedido',
  'novidades', 'tendencias', 'promocoes', 'politica-de-trocas',
  'moda', 'moda-feminina', 'moda-masculina', 'moda-unisex',
  'api', 'static', 'assets', 'sitemap', 'robots',
] as const

export type ReservedSlug = typeof RESERVED_SLUGS[number]

export const GENDER_SLUGS: string[] = ['moda', 'moda-feminina', 'moda-masculina']

/** Slug neutro para "todos os gêneros" */
export const ALL_GENDERS_SLUG = 'moda'

// ---------------------------------------------------------------------------
// Mapeamentos internos
// ---------------------------------------------------------------------------

type Gender = 'FEMININO' | 'MASCULINO' | 'UNISEX'

const GENDER_TO_SLUG: Record<Gender, string> = {
  FEMININO: 'moda-feminina',
  MASCULINO: 'moda-masculina',
  UNISEX: 'moda',  // UNISEX usa o slug neutro
}

const SLUG_TO_GENDER: Record<string, Gender> = {
  'moda-feminina': 'FEMININO',
  'moda-masculina': 'MASCULINO',
  'moda-unisex': 'UNISEX',  // mantém para backward-compat (redirects)
}

// ---------------------------------------------------------------------------
// Regex reutilizáveis
// ---------------------------------------------------------------------------

/** Segmento de URL válido: apenas letras minúsculas, dígitos e hífens simples. */
const VALID_SEGMENT_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** Product slug: qualquer prefixo seguido de exatamente 8 hex chars. */
const PRODUCT_SLUG_RE = /^(.+)-([a-f0-9]{8})$/

// ---------------------------------------------------------------------------
// 1. slugify
// ---------------------------------------------------------------------------

/**
 * Converte texto arbitrário em slug URL-safe.
 *
 * - Lowercase
 * - Remove acentos via decomposição NFD
 * - Substitui qualquer sequência de caracteres não-alfanuméricos por hífen
 * - Remove hífens duplicados, líderes e finais
 */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove combining diacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
}

// ---------------------------------------------------------------------------
// 2. generateShortId
// ---------------------------------------------------------------------------

/**
 * Gera um short ID hexadecimal de 8 caracteres a partir de um UUID via SHA-256.
 *
 * Utiliza a Web Crypto API (disponível em browsers modernos e Node ≥ 15).
 * O resultado é determinístico: o mesmo UUID sempre produz o mesmo short ID.
 */
export async function generateShortId(uuid: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(uuid)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  const hashHex = hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
  return hashHex.slice(0, 8)
}

// ---------------------------------------------------------------------------
// 3. isValidSlugSegment
// ---------------------------------------------------------------------------

/**
 * Valida se um segmento de URL obedece ao padrão `[a-z0-9]+(-[a-z0-9]+)*`.
 * Rejeita: vazio, maiúsculas, caracteres especiais, hífens no início/fim,
 * hífens consecutivos, espaços e path traversal.
 */
export function isValidSlugSegment(segment: string): boolean {
  return VALID_SEGMENT_RE.test(segment)
}

// ---------------------------------------------------------------------------
// 4. isProductSlug
// ---------------------------------------------------------------------------

/**
 * Detecta se um segmento é um slug de produto (termina com short ID de 8 hex chars).
 * Exige que haja um prefixo antes do short ID.
 */
export function isProductSlug(segment: string): boolean {
  return PRODUCT_SLUG_RE.test(segment)
}

// ---------------------------------------------------------------------------
// 5. extractShortId
// ---------------------------------------------------------------------------

/**
 * Extrai o short ID de 8 chars de um product slug.
 * Retorna `null` se o slug não seguir o padrão esperado.
 */
export function extractShortId(productSlug: string): string | null {
  const match = productSlug.match(PRODUCT_SLUG_RE)
  return match ? match[2] : null
}

// ---------------------------------------------------------------------------
// 6. genderToSlug
// ---------------------------------------------------------------------------

/** Mapeia o enum de gênero para o slug de URL correspondente. */
export function genderToSlug(gender: Gender): string {
  return GENDER_TO_SLUG[gender]
}

// ---------------------------------------------------------------------------
// 7. slugToGender
// ---------------------------------------------------------------------------

/** Mapeia o slug de URL para o enum de gênero. Retorna `null` se inválido ou neutro ("moda"). */
export function slugToGender(slug: string): Gender | null {
  return SLUG_TO_GENDER[slug] ?? null
}

/** Verifica se o slug é um prefixo de gênero válido (incluindo "moda" neutro). */
export function isGenderSlug(slug: string): boolean {
  return GENDER_SLUGS.includes(slug)
}

// ---------------------------------------------------------------------------
// 8. isReservedSlug
// ---------------------------------------------------------------------------

/** Verifica se o slug está na lista de slugs reservados do sistema. */
export function isReservedSlug(slug: string): boolean {
  return (RESERVED_SLUGS as readonly string[]).includes(slug)
}

// ---------------------------------------------------------------------------
// 9. buildProductUrl
// ---------------------------------------------------------------------------

/**
 * Monta a URL canônica de um produto.
 *
 * Resultado: `/{genderSlug}/{categorySlug}/{subcategorySlug}/{productSlug}-{shortId}`
 */
export function buildProductUrl(
  genderSlug: string,
  categorySlug: string,
  subcategorySlug: string,
  productSlug: string,
  shortId: string
): string {
  // Se shortId vazio, usar só o slug (sem trailing hyphen)
  const lastSegment = shortId ? `${productSlug}-${shortId}` : productSlug
  return `/${genderSlug}/${categorySlug}/${subcategorySlug}/${lastSegment}`
}

// ---------------------------------------------------------------------------
// 10. buildStoreUrl
// ---------------------------------------------------------------------------

/** Monta a URL da página de uma loja: `/loja/{storeSlug}` */
export function buildStoreUrl(storeSlug: string): string {
  return `/loja/${storeSlug}`
}

// ---------------------------------------------------------------------------
// 11. buildCategoryUrl
// ---------------------------------------------------------------------------

/**
 * Monta a URL de uma categoria, com subcategoria opcional.
 *
 * - Sem subcategoria: `/{genderSlug}/{categorySlug}`
 * - Com subcategoria: `/{genderSlug}/{categorySlug}/{subcategorySlug}`
 */
export function buildCategoryUrl(
  genderSlug: string,
  categorySlug: string,
  subcategorySlug?: string
): string {
  const base = `/${genderSlug}/${categorySlug}`
  return subcategorySlug ? `${base}/${subcategorySlug}` : base
}

// ---------------------------------------------------------------------------
// 12. buildStoreCategoryUrl
// ---------------------------------------------------------------------------

/**
 * Monta a URL de categoria dentro de uma loja, com subcategoria opcional.
 *
 * - Sem subcategoria: `/loja/{storeSlug}/{categorySlug}`
 * - Com subcategoria: `/loja/{storeSlug}/{categorySlug}/{subcategorySlug}`
 */
export function buildStoreCategoryUrl(
  storeSlug: string,
  categorySlug: string,
  subcategorySlug?: string
): string {
  const base = `/loja/${storeSlug}/${categorySlug}`
  return subcategorySlug ? `${base}/${subcategorySlug}` : base
}
