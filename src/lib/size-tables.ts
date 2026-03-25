// lib/size-tables.ts
import { supabase } from './supabase';

// Helper function para parsear o campo sizes se vier como string JSON
function parseSizesField(sizes: any): SizeData[] {
  if (!sizes) return [];
  if (Array.isArray(sizes)) return sizes;
  if (typeof sizes === 'string') {
    try {
      const parsed = JSON.parse(sizes);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.error('Erro ao parsear campo sizes:', e);
      return [];
    }
  }
  return [];
}

// Tipos para tabelas de tamanho
export interface SizeData {
  size: string;
  measurements: string;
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

export interface SizeTable {
  id: string;
  name: string;
  description?: string;
  sizes: SizeData[];
  gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
  is_active: boolean;
  is_default: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface CategorySizeTable extends SizeTable {
  category_id: string;
  created_by?: string;
}

export interface SubcategorySizeTable extends SizeTable {
  subcategory_id: string;
  created_by?: string;
}

export interface SizeTableTemplate {
  id: string;
  name: string;
  description?: string;
  template_type: 'size_color' | 'size_only' | 'color_only' | 'simple';
  size_table_config: any;
  color_matrix_config?: any;
  category_id?: string;
  subcategory_id?: string;
  is_public: boolean;
  usage_count: number;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

// Função para buscar tabelas de categoria
export async function getCategorySizeTables(
  categoryId?: string,
  gender?: string,
  activeOnly: boolean = true
): Promise<CategorySizeTable[]> {
  try {
    let query = supabase
      .from('category_size_tables')
      .select(`
        *,
        product_categories!inner(name, slug)
      `)
      .order('sort_order', { ascending: true });

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    if (gender) {
      query = query.eq('gender', gender);
    }

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Erro ao buscar tabelas de categoria:', error);
      throw error;
    }

    // Parsear o campo sizes para cada tabela
    if (data) {
      data.forEach((table: any) => {
        if (table.sizes) {
          table.sizes = parseSizesField(table.sizes);
        }
      });
    }

    return data || [];
  } catch (error) {
    console.error('Erro ao buscar tabelas de categoria:', error);
    return [];
  }
}

// Função para buscar tabelas de subcategoria
export async function getSubcategorySizeTables(
  subcategoryId?: string,
  gender?: string,
  activeOnly: boolean = true
): Promise<SubcategorySizeTable[]> {
  try {
    let query = supabase
      .from('subcategory_size_tables')
      .select(`
        *,
        product_subcategories!inner(name, slug)
      `)
      .order('sort_order', { ascending: true });

    if (subcategoryId) {
      query = query.eq('subcategory_id', subcategoryId);
    }

    if (gender) {
      query = query.eq('gender', gender);
    }

    if (activeOnly) {
      query = query.eq('is_active', true);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Erro ao buscar tabelas de subcategoria:', error);
      throw error;
    }

    // Parsear o campo sizes para cada tabela
    if (data) {
      data.forEach((table: any) => {
        if (table.sizes) {
          table.sizes = parseSizesField(table.sizes);
        }
      });
    }

    return data || [];
  } catch (error) {
    console.error('Erro ao buscar tabelas de subcategoria:', error);
    return [];
  }
}

// Função para buscar templates de tabela
export async function getSizeTableTemplates(
  categoryId?: string,
  subcategoryId?: string,
  publicOnly: boolean = true
): Promise<SizeTableTemplate[]> {
  try {
    let query = supabase
      .from('size_table_templates')
      .select('*')
      .order('usage_count', { ascending: false });

    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }

    if (subcategoryId) {
      query = query.eq('subcategory_id', subcategoryId);
    }

    if (publicOnly) {
      query = query.eq('is_public', true);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Erro ao buscar templates de tabela:', error);
      throw error;
    }

    return data || [];
  } catch (error) {
    console.error('Erro ao buscar templates de tabela:', error);
    return [];
  }
}

// Função para buscar tabela de tamanho de um produto
export async function getProductSizeChart(productId: string): Promise<{
  categoryTable?: CategorySizeTable;
  subcategoryTable?: SubcategorySizeTable;
}> {
  try {
    // Buscar produto com suas categorias
    const { error: productError } = await supabase
      .from('products')
      .select(`
        id,
        category_id,
        subcategory_id,
        size_chart_id,
        subcategory_size_chart_id
      `)
      .eq('id', productId)
      .single();

    if (productError) {
      console.error('Erro ao buscar produto:', productError);
      throw productError;
    }

    const result: {
      categoryTable?: CategorySizeTable;
      subcategoryTable?: SubcategorySizeTable;
    } = {};

    // Primeiro, verificar se há tabelas selecionadas no inventory (prioridade)
    // Buscar tabelas do inventory para encontrar qual foi selecionada
    const { data: inventoryData, error: inventoryError } = await supabase
      .from('product_inventory')
      .select('id, size_table_id, subcategory_size_table_id, size_name')
      .eq('product_id', productId)
      .eq('is_active', true)
      .limit(100);

    if (inventoryError) {
      console.warn('Erro ao buscar inventory para tabela:', inventoryError);
    }

    // Encontrar a tabela mais comum no inventory (a que foi realmente selecionada)
    if (inventoryData && inventoryData.length > 0) {
      // Contar frequência de cada tabela
      const tableCounts = new Map<string, { type: 'category' | 'subcategory', count: number }>();
      
      inventoryData.forEach((item: any) => {
        if (item.subcategory_size_table_id) {
          const key = item.subcategory_size_table_id;
          const current = tableCounts.get(key) || { type: 'subcategory' as const, count: 0 };
          tableCounts.set(key, { type: 'subcategory', count: current.count + 1 });
        }
        if (item.size_table_id) {
          const key = item.size_table_id;
          const current = tableCounts.get(key) || { type: 'category' as const, count: 0 };
          tableCounts.set(key, { type: 'category', count: current.count + 1 });
        }
      });

      // Encontrar a tabela mais frequente (prioridade: subcategoria > categoria)
      let selectedTableId: string | null = null;
      let selectedTableType: 'category' | 'subcategory' | null = null;
      let maxCount = 0;

      tableCounts.forEach((value, tableId) => {
        if (value.count > maxCount || (value.count === maxCount && value.type === 'subcategory' && selectedTableType === 'category')) {
          maxCount = value.count;
          selectedTableType = value.type;
          selectedTableId = tableId;
        }
      });

      // Buscar a tabela selecionada
      if (selectedTableId && selectedTableType === 'subcategory') {
        const { data: subcategoryTable, error: subcategoryError } = await supabase
          .from('subcategory_size_tables')
          .select(`
            *,
            product_subcategories(name, slug)
          `)
          .eq('id', selectedTableId)
          .single();

        if (!subcategoryError && subcategoryTable) {
          // Parsear o campo sizes se vier como string JSON
          subcategoryTable.sizes = parseSizesField(subcategoryTable.sizes);
          result.subcategoryTable = subcategoryTable;
          return result; // Retornar imediatamente se encontrou na subcategoria
        }
      }

      if (selectedTableId && selectedTableType === 'category') {
        const { data: categoryTable, error: categoryError } = await supabase
          .from('category_size_tables')
          .select(`
            *,
            product_categories(name, slug)
          `)
          .eq('id', selectedTableId)
          .single();

        if (!categoryError && categoryTable) {
          // Parsear o campo sizes se vier como string JSON
          categoryTable.sizes = parseSizesField(categoryTable.sizes);
          result.categoryTable = categoryTable;
          return result; // Retornar imediatamente se encontrou na categoria
        }
      }
    }

    // Se não encontrou tabela no inventory, verificar se há inventory mas sem tabelas selecionadas
    if (!result.categoryTable && !result.subcategoryTable) {
      if (inventoryData && inventoryData.length > 0) {
        const hasNullTables = inventoryData.some((item: any) => 
          !item.size_table_id && !item.subcategory_size_table_id
        );
        if (hasNullTables) {
          console.warn('⚠️ [getProductSizeChart] Inventory existe mas não tem tabelas selecionadas (size_table_id ou subcategory_size_table_id são null)');
        } else {
          console.warn('⚠️ [getProductSizeChart] Nenhuma tabela encontrada no inventory. Verifique se as tabelas existem no banco.');
        }
      } else {
        console.warn('⚠️ [getProductSizeChart] Produto não tem inventory ativo. Não é possível determinar qual tabela usar.');
      }
    }

    return result;
  } catch (error) {
    console.error('Erro ao buscar tabela de tamanho do produto:', error);
    return {};
  }
}

// Função para criar nova tabela de categoria
export async function createCategorySizeTable(
  categoryId: string,
  data: {
    name: string;
    description?: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_default?: boolean;
    created_by?: string;
  }
): Promise<CategorySizeTable> {
  try {
    const isDefault = data.is_default || false;
    
    // Verificar se já existe uma tabela com a mesma combinação (category_id, gender, is_default)
    const { data: existingTable, error: checkError } = await supabase
      .from('category_size_tables')
      .select('*')
      .eq('category_id', categoryId)
      .eq('gender', data.gender)
      .eq('is_default', isDefault)
      .maybeSingle();
    
    if (checkError && checkError.code !== 'PGRST116') {
      console.error('Erro ao verificar tabela existente:', checkError);
      throw new Error('Erro ao verificar se a tabela já existe');
    }
    
    // Se já existe uma tabela com a mesma combinação
    if (existingTable) {
      // Se for do mesmo vendedor (ou ambos são null/undefined), atualizar ao invés de criar
      const sameSeller = (existingTable.created_by === data.created_by) || 
                         (!existingTable.created_by && !data.created_by);
      
      if (sameSeller) {
        console.log('🔄 Tabela já existe para este vendedor, atualizando ao invés de criar:', existingTable.id);
        return await updateCategorySizeTable(existingTable.id, {
          name: data.name,
          description: data.description,
          sizes: data.sizes,
          gender: data.gender,
          is_default: isDefault,
        });
      } else {
        // Se for de outro vendedor, mostrar erro apropriado
        throw new Error(
          `Já existe uma tabela ${isDefault ? 'padrão' : ''} para esta categoria e gênero criada por outro vendedor. ` +
          `Você pode criar uma nova tabela, mas não pode marcá-la como padrão se já existir uma tabela padrão.`
        );
      }
    }
    
    // Se is_default = true, desativar outras tabelas padrão da mesma categoria/gênero
    // (só se não for atualizar uma existente, que já foi tratado acima)
    if (isDefault) {
      let updateQuery = supabase
        .from('category_size_tables')
        .update({ is_default: false })
        .eq('category_id', categoryId)
        .eq('gender', data.gender)
        .eq('is_default', true);
      
      // Se tem created_by, não desativar tabelas do mesmo vendedor (já serão atualizadas)
      if (data.created_by) {
        updateQuery = updateQuery.neq('created_by', data.created_by);
      }
      
      const { error: updateError } = await updateQuery;
      
      if (updateError) {
        console.warn('Aviso: Não foi possível desativar outras tabelas padrão:', updateError);
        // Não falhar a criação por causa disso, apenas logar
      }
    }
    
    // Primeiro, inserir sem o relacionamento para evitar problemas com inner join
    const { data: insertedData, error: insertError } = await supabase
      .from('category_size_tables')
      .insert({
        category_id: categoryId,
        name: data.name,
        description: data.description,
        sizes: data.sizes,
        gender: data.gender,
        is_default: isDefault,
        is_active: true,
        sort_order: 0,
        created_by: data.created_by
      })
      .select('*')
      .single();

    if (insertError) {
      console.error('Erro ao criar tabela de categoria:', insertError);
      
      // Tratamento específico para constraint única
      if (insertError.code === '23505' || insertError.message?.includes('duplicate key') || insertError.message?.includes('unique constraint')) {
        throw new Error(
          `Já existe uma tabela ${isDefault ? 'padrão' : ''} para esta categoria e gênero. ` +
          `Por favor, edite a tabela existente ou crie uma nova sem marcá-la como padrão.`
        );
      }
      
      // Tratamento de erros de permissão e RLS
      if (insertError.code === 'PGRST116' || insertError.message?.includes('0 rows')) {
        throw new Error('Não foi possível criar a tabela. Verifique se a categoria existe e se você tem permissão para criar tabelas.');
      }
      
      if (insertError.code === 'PGRST301' || insertError.message?.includes('permission') || insertError.message?.includes('RLS')) {
        throw new Error('Você não tem permissão para criar tabelas de tamanho. Verifique as políticas de segurança.');
      }
      
      throw new Error(insertError.message || 'Erro ao criar tabela de categoria');
    }

    if (!insertedData) {
      throw new Error('Nenhuma tabela foi criada. Verifique os dados e tente novamente.');
    }

    // Buscar dados completos com relacionamento após inserção
    const { data: result, error: selectError } = await supabase
      .from('category_size_tables')
      .select(`
        *,
        product_categories(name, slug)
      `)
      .eq('id', insertedData.id)
      .single();

    if (selectError) {
      console.warn('Erro ao buscar dados completos da tabela criada:', selectError);
      // Retornar os dados inseridos mesmo sem o relacionamento
      return insertedData as CategorySizeTable;
    }

    return result;
  } catch (error) {
    console.error('Erro ao criar tabela de categoria:', error);
    
    if (error instanceof Error) {
      throw error;
    }
    
    throw new Error('Erro desconhecido ao criar tabela de categoria');
  }
}

// Função para criar nova tabela de subcategoria
export async function createSubcategorySizeTable(
  subcategoryId: string,
  data: {
    name: string;
    description?: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_default?: boolean;
    created_by?: string;
  }
): Promise<SubcategorySizeTable> {
  try {
    const isDefault = data.is_default || false;
    
    // Verificar se já existe uma tabela com a mesma combinação (subcategory_id, gender, is_default)
    const { data: existingTable, error: checkError } = await supabase
      .from('subcategory_size_tables')
      .select('*')
      .eq('subcategory_id', subcategoryId)
      .eq('gender', data.gender)
      .eq('is_default', isDefault)
      .maybeSingle();
    
    if (checkError && checkError.code !== 'PGRST116') {
      console.error('Erro ao verificar tabela existente:', checkError);
      throw new Error('Erro ao verificar se a tabela já existe');
    }
    
    // Se já existe uma tabela com a mesma combinação
    if (existingTable) {
      // Se for do mesmo vendedor (ou ambos são null/undefined), atualizar ao invés de criar
      const sameSeller = (existingTable.created_by === data.created_by) || 
                         (!existingTable.created_by && !data.created_by);
      
      if (sameSeller) {
        console.log('🔄 Tabela já existe para este vendedor, atualizando ao invés de criar:', existingTable.id);
        return await updateSubcategorySizeTable(existingTable.id, {
          name: data.name,
          description: data.description,
          sizes: data.sizes,
          gender: data.gender,
          is_default: isDefault,
        });
      } else {
        // Se for de outro vendedor, mostrar erro apropriado
        throw new Error(
          `Já existe uma tabela ${isDefault ? 'padrão' : ''} para esta subcategoria e gênero criada por outro vendedor. ` +
          `Você pode criar uma nova tabela, mas não pode marcá-la como padrão se já existir uma tabela padrão.`
        );
      }
    }
    
    // Se is_default = true, desativar outras tabelas padrão da mesma subcategoria/gênero
    // (só se não for atualizar uma existente, que já foi tratado acima)
    if (isDefault) {
      let updateQuery = supabase
        .from('subcategory_size_tables')
        .update({ is_default: false })
        .eq('subcategory_id', subcategoryId)
        .eq('gender', data.gender)
        .eq('is_default', true);
      
      // Se tem created_by, não desativar tabelas do mesmo vendedor (já serão atualizadas)
      if (data.created_by) {
        updateQuery = updateQuery.neq('created_by', data.created_by);
      }
      
      const { error: updateError } = await updateQuery;
      
      if (updateError) {
        console.warn('Aviso: Não foi possível desativar outras tabelas padrão:', updateError);
        // Não falhar a criação por causa disso, apenas logar
      }
    }
    
    // Primeiro, inserir sem o relacionamento para evitar problemas com inner join
    const { data: insertedData, error: insertError } = await supabase
      .from('subcategory_size_tables')
      .insert({
        subcategory_id: subcategoryId,
        name: data.name,
        description: data.description,
        sizes: data.sizes,
        gender: data.gender,
        is_default: isDefault,
        is_active: true,
        sort_order: 0,
        created_by: data.created_by
      })
      .select('*')
      .single();

    if (insertError) {
      console.error('Erro ao criar tabela de subcategoria:', insertError);
      
      // Tratamento específico para constraint única
      if (insertError.code === '23505' || insertError.message?.includes('duplicate key') || insertError.message?.includes('unique constraint')) {
        throw new Error(
          `Já existe uma tabela ${isDefault ? 'padrão' : ''} para esta subcategoria e gênero. ` +
          `Por favor, edite a tabela existente ou crie uma nova sem marcá-la como padrão.`
        );
      }
      
      // Tratamento de erros de permissão e RLS
      if (insertError.code === 'PGRST116' || insertError.message?.includes('0 rows')) {
        throw new Error('Não foi possível criar a tabela. Verifique se a subcategoria existe e se você tem permissão para criar tabelas.');
      }
      
      if (insertError.code === 'PGRST301' || insertError.message?.includes('permission') || insertError.message?.includes('RLS')) {
        throw new Error('Você não tem permissão para criar tabelas de tamanho. Verifique as políticas de segurança.');
      }
      
      throw new Error(insertError.message || 'Erro ao criar tabela de subcategoria');
    }

    if (!insertedData) {
      throw new Error('Nenhuma tabela foi criada. Verifique os dados e tente novamente.');
    }

    // Buscar dados completos com relacionamento após inserção
    const { data: result, error: selectError } = await supabase
      .from('subcategory_size_tables')
      .select(`
        *,
        product_subcategories(name, slug)
      `)
      .eq('id', insertedData.id)
      .single();

    if (selectError) {
      console.warn('Erro ao buscar dados completos da tabela criada:', selectError);
      // Retornar os dados inseridos mesmo sem o relacionamento
      return insertedData as SubcategorySizeTable;
    }

    return result;
  } catch (error) {
    console.error('Erro ao criar tabela de subcategoria:', error);
    
    if (error instanceof Error) {
      throw error;
    }
    
    throw new Error('Erro desconhecido ao criar tabela de subcategoria');
  }
}

// Função para atualizar tabela de categoria
export async function updateCategorySizeTable(
  id: string,
  updates: Partial<{
    name: string;
    description: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_active: boolean;
    is_default: boolean;
    sort_order: number;
  }>
): Promise<CategorySizeTable> {
  try {
    if (!id) {
      throw new Error('ID da tabela é obrigatório para atualização');
    }

    // Lista de campos permitidos para atualização (evitar campos protegidos como created_by, created_at, etc)
    const allowedFields = ['name', 'description', 'sizes', 'gender', 'is_active', 'is_default', 'sort_order'];
    
    // Filtrar campos undefined/null e garantir tipos corretos
    const cleanUpdates: Record<string, any> = {};
    Object.entries(updates).forEach(([key, value]) => {
      // Ignorar campos não permitidos
      if (!allowedFields.includes(key)) {
        console.warn(`⚠️ Campo "${key}" não é permitido para atualização e será ignorado`);
        return;
      }
      
      // Ignorar undefined, mas permitir null e outros valores válidos
      if (value !== undefined) {
        // Para description, converter string vazia para null
        if (key === 'description' && value === '') {
          cleanUpdates[key] = null;
        } 
        // Para sizes, garantir que é um array válido
        else if (key === 'sizes') {
          if (!Array.isArray(value)) {
            throw new Error('Campo sizes deve ser um array');
          }
          if (value.length === 0) {
            throw new Error('A tabela deve ter pelo menos um tamanho');
          }
          cleanUpdates[key] = value;
        }
        // Para outros campos, usar valor diretamente
        else {
          cleanUpdates[key] = value;
        }
      }
    });

    if (Object.keys(cleanUpdates).length === 0) {
      throw new Error('Nenhum campo para atualizar foi fornecido');
    }

    // Verificar se a tabela existe e obter informações antes de tentar atualizar
    const { data: existingTable, error: checkError } = await supabase
      .from('category_size_tables')
      .select('id, name, created_by, category_id')
      .eq('id', id)
      .maybeSingle();
    
    if (checkError) {
      console.error('❌ Erro ao verificar tabela:', checkError);
      throw new Error(`Erro ao verificar tabela: ${checkError.message}`);
    }
    
    if (!existingTable) {
      throw new Error(`Tabela com ID ${id} não encontrada. Ela pode ter sido deletada.`);
    }

    // Obter usuário atual e seller_profile para verificar permissões
    const { data: { user } } = await supabase.auth.getUser();

    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      sellerProfileId = sellerProfile?.id || null;
    }

    // Tabelas padrão (created_by IS NULL) NÃO podem ser editadas por vendedores
    if (!existingTable.created_by) {
      throw new Error('Não é possível editar tabelas padrão do sistema. Crie uma nova tabela personalizada.');
    }

    if (existingTable.created_by !== sellerProfileId) {
      throw new Error('Esta tabela foi criada por outro vendedor. Você só pode editar tabelas que você criou.');
    }

    const updateQuery = supabase
      .from('category_size_tables')
      .update(cleanUpdates)
      .eq('id', id)
      .eq('created_by', existingTable.created_by);

    const { data, error } = await updateQuery
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('❌ Erro ao atualizar tabela de categoria:', error);
      console.error('ID:', id);
      console.error('Updates:', cleanUpdates);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', error.details);
      console.error('Error hint:', error.hint);
      
      // Tratar erro 406 Not Acceptable
      if (error.code === 'PGRST301' || error.message?.includes('406') || error.message?.includes('Not Acceptable')) {
        // Se passou na verificação de permissões mas ainda deu erro, é problema de RLS
        throw new Error('Erro ao atualizar: permissão negada pelas políticas RLS do banco de dados. Verifique se as políticas permitem UPDATE para esta tabela.');
      }
      
      // Verificar se é erro de permissão ou RLS
      if (error.code === 'PGRST116' || error.message?.includes('0 rows')) {
        throw new Error('Não foi possível atualizar a tabela. Verifique se você tem permissão para editar esta tabela ou se as políticas RLS estão configuradas corretamente.');
      }
      
      throw error;
    }

    if (!data) {
      throw new Error('Nenhuma linha foi atualizada. Verifique se você tem permissão para atualizar esta tabela ou se as políticas RLS estão configuradas corretamente.');
    }

    return data;
  } catch (error) {
    console.error('Erro ao atualizar tabela de categoria:', error);
    throw error;
  }
}

// Função para atualizar tabela de subcategoria
export async function updateSubcategorySizeTable(
  id: string,
  updates: Partial<{
    name: string;
    description: string;
    sizes: SizeData[];
    gender: 'MASCULINO' | 'FEMININO' | 'UNISEX';
    is_active: boolean;
    is_default: boolean;
    sort_order: number;
  }>
): Promise<SubcategorySizeTable> {
  try {
    if (!id) {
      throw new Error('ID da tabela é obrigatório para atualização');
    }

    // Lista de campos permitidos para atualização (evitar campos protegidos como created_by, created_at, etc)
    const allowedFields = ['name', 'description', 'sizes', 'gender', 'is_active', 'is_default', 'sort_order'];
    
    // Filtrar campos undefined/null e garantir tipos corretos
    const cleanUpdates: Record<string, any> = {};
    Object.entries(updates).forEach(([key, value]) => {
      // Ignorar campos não permitidos
      if (!allowedFields.includes(key)) {
        console.warn(`⚠️ Campo "${key}" não é permitido para atualização e será ignorado`);
        return;
      }
      
      // Ignorar undefined, mas permitir null e outros valores válidos
      if (value !== undefined) {
        // Para description, converter string vazia para null
        if (key === 'description' && value === '') {
          cleanUpdates[key] = null;
        } 
        // Para sizes, garantir que é um array válido
        else if (key === 'sizes') {
          if (!Array.isArray(value)) {
            throw new Error('Campo sizes deve ser um array');
          }
          if (value.length === 0) {
            throw new Error('A tabela deve ter pelo menos um tamanho');
          }
          cleanUpdates[key] = value;
        }
        // Para outros campos, usar valor diretamente
        else {
          cleanUpdates[key] = value;
        }
      }
    });

    if (Object.keys(cleanUpdates).length === 0) {
      throw new Error('Nenhum campo para atualizar foi fornecido');
    }

    // Verificar se a tabela existe e obter informações antes de tentar atualizar
    const { data: existingTable, error: checkError } = await supabase
      .from('subcategory_size_tables')
      .select('id, name, created_by, subcategory_id')
      .eq('id', id)
      .maybeSingle();
    
    if (checkError) {
      console.error('❌ Erro ao verificar tabela:', checkError);
      throw new Error(`Erro ao verificar tabela: ${checkError.message}`);
    }
    
    if (!existingTable) {
      throw new Error(`Tabela com ID ${id} não encontrada. Ela pode ter sido deletada.`);
    }

    // Obter usuário atual e seller_profile para verificar permissões
    const { data: { user } } = await supabase.auth.getUser();

    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      sellerProfileId = sellerProfile?.id || null;
    }

    // Tabelas padrão (created_by IS NULL) NÃO podem ser editadas por vendedores
    if (!existingTable.created_by) {
      throw new Error('Não é possível editar tabelas padrão do sistema. Crie uma nova tabela personalizada.');
    }

    if (existingTable.created_by !== sellerProfileId) {
      throw new Error('Esta tabela foi criada por outro vendedor. Você só pode editar tabelas que você criou.');
    }

    const updateQuery = supabase
      .from('subcategory_size_tables')
      .update(cleanUpdates)
      .eq('id', id)
      .eq('created_by', existingTable.created_by);

    const { data, error } = await updateQuery
      .select('*')
      .maybeSingle();

    if (error) {
      console.error('❌ Erro ao atualizar tabela de subcategoria:', error);
      console.error('ID:', id);
      console.error('Updates:', cleanUpdates);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', error.details);
      console.error('Error hint:', error.hint);
      
      // Tratar erro 406 Not Acceptable
      if (error.code === 'PGRST301' || error.message?.includes('406') || error.message?.includes('Not Acceptable')) {
        // Se passou na verificação de permissões mas ainda deu erro, é problema de RLS
        throw new Error('Erro ao atualizar: permissão negada pelas políticas RLS do banco de dados. Verifique se as políticas permitem UPDATE para esta tabela.');
      }
      
      // Verificar se é erro de permissão ou RLS
      if (error.code === 'PGRST116' || error.message?.includes('0 rows')) {
        throw new Error('Não foi possível atualizar a tabela. Verifique se você tem permissão para editar esta tabela ou se as políticas RLS estão configuradas corretamente.');
      }
      
      throw error;
    }

    if (!data) {
      throw new Error('Nenhuma linha foi atualizada. Verifique se você tem permissão para atualizar esta tabela ou se as políticas RLS estão configuradas corretamente.');
    }

    return data;
  } catch (error) {
    console.error('Erro ao atualizar tabela de subcategoria:', error);
    throw error;
  }
}

// Função para deletar tabela de categoria
export async function deleteCategorySizeTable(id: string): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();

    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      sellerProfileId = sellerProfile?.id || null;
    }

    // Verificar se há produtos usando esta tabela (em products e product_inventory)
    const { data: productsUsingTable, error: checkError } = await supabase
      .from('products')
      .select('id, name')
      .eq('size_chart_id', id)
      .limit(10);

    if (checkError) {
      throw new Error(`Erro ao verificar produtos: ${checkError.message}`);
    }

    // Também verificar no inventory
    const { data: inventoryUsingTable, error: inventoryCheckError } = await supabase
      .from('product_inventory')
      .select('product_id, products!inner(id, name)')
      .eq('size_table_id', id)
      .eq('is_active', true)
      .limit(10);

    if (inventoryCheckError) {
      // Não é crítico, apenas logar
      console.warn('Aviso ao verificar inventory:', inventoryCheckError);
    }

    // Combinar produtos encontrados
    const allProductsUsingTable: Array<{ id: string; name: string }> = [];
    
    if (productsUsingTable) {
      allProductsUsingTable.push(...productsUsingTable);
    }
    
    if (inventoryUsingTable) {
      inventoryUsingTable.forEach((item: any) => {
        if (item.products && !allProductsUsingTable.find(p => p.id === item.products.id)) {
          allProductsUsingTable.push(item.products);
        }
      });
    }

    if (allProductsUsingTable.length > 0) {
      const productNames = allProductsUsingTable.map(p => p.name).join(', ');
      throw new Error(
        `Não é possível deletar esta tabela porque ela está sendo usada por ${allProductsUsingTable.length} produto(s): ${productNames}. ` +
        `Remova a referência da tabela nos produtos antes de deletá-la.`
      );
    }

    // Verificar permissões antes de deletar
    const { data: existingTable, error: tableError } = await supabase
      .from('category_size_tables')
      .select('id, created_by')
      .eq('id', id)
      .maybeSingle();

    if (tableError) {
      throw new Error(`Erro ao verificar tabela: ${tableError.message}`);
    }

    if (!existingTable) {
      throw new Error('Tabela não encontrada. Ela pode ter sido deletada.');
    }

    if (!existingTable.created_by) {
      throw new Error('Não é possível deletar tabelas padrão do sistema.');
    }

    if (existingTable.created_by !== sellerProfileId) {
      throw new Error('Você só pode deletar tabelas que você criou.');
    }

    const { data, error } = await supabase
      .from('category_size_tables')
      .delete()
      .eq('id', id)
      .select();

    if (error) {
      if (error.code === '23503' || error.message?.includes('foreign key') || error.message?.includes('constraint')) {
        throw new Error(
          'Não é possível deletar esta tabela porque ela está sendo referenciada por outros dados no banco. ' +
          'Remova todas as referências antes de tentar deletar novamente.'
        );
      }

      if (error.code === 'PGRST301' || error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('RLS')) {
        throw new Error('Erro de permissão ao deletar tabela. Verifique se você tem permissão.');
      }

      throw new Error(error.message || 'Erro desconhecido ao deletar tabela');
    }

    if (!data || data.length === 0) {
      // Verificar se a tabela ainda existe
      const { data: stillExists } = await supabase
        .from('category_size_tables')
        .select('id')
        .eq('id', id)
        .maybeSingle();

      if (stillExists) {
        throw new Error(
          'A deleção não foi executada. Verifique as políticas RLS de DELETE na tabela category_size_tables.'
        );
      }
    }
  } catch (error) {
    console.error('❌ Erro ao deletar tabela de categoria:', error);
    throw error;
  }
}

// Função para deletar tabela de subcategoria
export async function deleteSubcategorySizeTable(id: string): Promise<void> {
  try {
    const { data: { user } } = await supabase.auth.getUser();

    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      sellerProfileId = sellerProfile?.id || null;
    }

    // Verificar se há produtos usando esta tabela
    const { data: productsUsingTable, error: checkError } = await supabase
      .from('products')
      .select('id, name')
      .eq('subcategory_size_chart_id', id)
      .limit(10);

    if (checkError) {
      throw new Error(`Erro ao verificar produtos: ${checkError.message}`);
    }

    const { data: inventoryUsingTable, error: inventoryCheckError } = await supabase
      .from('product_inventory')
      .select('product_id, products!inner(id, name)')
      .eq('subcategory_size_table_id', id)
      .eq('is_active', true)
      .limit(10);

    if (inventoryCheckError) {
      console.warn('Aviso ao verificar inventory:', inventoryCheckError);
    }

    const allProductsUsingTable: Array<{ id: string; name: string }> = [];

    if (productsUsingTable) {
      allProductsUsingTable.push(...productsUsingTable);
    }

    if (inventoryUsingTable) {
      inventoryUsingTable.forEach((item: any) => {
        if (item.products && !allProductsUsingTable.find(p => p.id === item.products.id)) {
          allProductsUsingTable.push(item.products);
        }
      });
    }

    if (allProductsUsingTable.length > 0) {
      const productNames = allProductsUsingTable.map(p => p.name).join(', ');
      throw new Error(
        `Não é possível deletar esta tabela porque ela está sendo usada por ${allProductsUsingTable.length} produto(s): ${productNames}. ` +
        `Remova a referência da tabela nos produtos antes de deletá-la.`
      );
    }

    // Verificar permissões antes de deletar
    const { data: existingTable, error: tableError } = await supabase
      .from('subcategory_size_tables')
      .select('id, created_by')
      .eq('id', id)
      .maybeSingle();

    if (tableError) {
      throw new Error(`Erro ao verificar tabela: ${tableError.message}`);
    }

    if (!existingTable) {
      throw new Error('Tabela não encontrada. Ela pode ter sido deletada.');
    }

    if (!existingTable.created_by) {
      throw new Error('Não é possível deletar tabelas padrão do sistema.');
    }

    if (existingTable.created_by !== sellerProfileId) {
      throw new Error('Você só pode deletar tabelas que você criou.');
    }

    const { data, error } = await supabase
      .from('subcategory_size_tables')
      .delete()
      .eq('id', id)
      .select();

    if (error) {
      if (error.code === '23503' || error.message?.includes('foreign key') || error.message?.includes('constraint')) {
        throw new Error(
          'Não é possível deletar esta tabela porque ela está sendo referenciada por outros dados no banco. ' +
          'Remova todas as referências antes de tentar deletar novamente.'
        );
      }

      if (error.code === 'PGRST301' || error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('RLS')) {
        throw new Error('Erro de permissão ao deletar tabela. Verifique se você tem permissão.');
      }

      throw new Error(error.message || 'Erro desconhecido ao deletar tabela');
    }

    if (!data || data.length === 0) {
      const { data: stillExists } = await supabase
        .from('subcategory_size_tables')
        .select('id')
        .eq('id', id)
        .maybeSingle();

      if (stillExists) {
        throw new Error(
          'A deleção não foi executada. Verifique as políticas RLS de DELETE na tabela subcategory_size_tables.'
        );
      }
    }
  } catch (error) {
    console.error('Erro ao deletar tabela de subcategoria:', error);
    throw error;
  }
}

// Função para buscar tabelas disponíveis para uma categoria
export async function getAvailableSizeTablesForCategory(
  categoryId: string,
  gender?: string
): Promise<{
  categoryTables: CategorySizeTable[];
  subcategoryTables: SubcategorySizeTable[];
}> {
  try {
    const [categoryTables, subcategoryTables] = await Promise.all([
      getCategorySizeTables(categoryId, gender, true),
      // Buscar subcategorias da categoria
      supabase
        .from('product_subcategories')
        .select(`
          id,
          subcategory_size_tables!inner(*)
        `)
        .eq('category_id', categoryId)
        .then(({ data }) => {
          if (!data) return [];
          return data.flatMap(sub => 
            sub.subcategory_size_tables?.filter((table: any) => 
              !gender || table.gender === gender
            ) || []
          );
        })
    ]);

    return {
      categoryTables,
      subcategoryTables
    };
  } catch (error) {
    console.error('Erro ao buscar tabelas disponíveis:', error);
    return {
      categoryTables: [],
      subcategoryTables: []
    };
  }
}
