/**
 * Mapa de categorias complementares para o touchpoint "Complete o Look".
 * Chave: category_id (UUID da tabela `categories`)
 * Valor: array de category_ids complementares
 *
 * TODO: Preencher com os UUIDs reais do banco.
 * Execute para obter os IDs: SELECT id, name FROM categories ORDER BY name;
 */
export const COMPLEMENTARY_CATEGORIES: Record<string, string[]> = {
  // Exemplo (substituir pelos UUIDs reais):
  // 'uuid-vestidos': ['uuid-calcados', 'uuid-bolsas', 'uuid-acessorios'],
  // 'uuid-camisetas': ['uuid-calcas', 'uuid-tenis', 'uuid-bones'],
  // 'uuid-calcas': ['uuid-camisetas', 'uuid-tenis'],
  // 'uuid-calcados': ['uuid-bolsas', 'uuid-acessorios'],
};
