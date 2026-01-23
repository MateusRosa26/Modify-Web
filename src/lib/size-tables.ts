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
          console.log('📏 [getProductSizeChart] Tabela de subcategoria encontrada:', {
            id: subcategoryTable.id,
            name: subcategoryTable.name,
            sizesRaw: subcategoryTable.sizes,
            sizesType: typeof subcategoryTable.sizes,
            isArray: Array.isArray(subcategoryTable.sizes)
          });
          // Parsear o campo sizes se vier como string JSON
          subcategoryTable.sizes = parseSizesField(subcategoryTable.sizes);
          console.log('📏 [getProductSizeChart] Tabela de subcategoria após parse:', {
            sizesParsed: subcategoryTable.sizes,
            sizesCount: subcategoryTable.sizes?.length || 0
          });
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
          console.log('📏 [getProductSizeChart] Tabela de categoria encontrada:', {
            id: categoryTable.id,
            name: categoryTable.name,
            sizesRaw: categoryTable.sizes,
            sizesType: typeof categoryTable.sizes,
            isArray: Array.isArray(categoryTable.sizes)
          });
          // Parsear o campo sizes se vier como string JSON
          categoryTable.sizes = parseSizesField(categoryTable.sizes);
          console.log('📏 [getProductSizeChart] Tabela de categoria após parse:', {
            sizesParsed: categoryTable.sizes,
            sizesCount: categoryTable.sizes?.length || 0
          });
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
    
    console.log('📋 Tabela encontrada:', existingTable);
    console.log('🔄 Tentando atualizar categoria:', { id, cleanUpdates });

    // Obter usuário atual e seller_profile para verificar permissões
    const { data: { user } } = await supabase.auth.getUser();
    
    // Buscar seller_profile.id do usuário atual
    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      sellerProfileId = sellerProfile?.id || null;
    }
    
    console.log('👤 Usuário atual:', user?.id);
    console.log('🏪 Seller Profile ID:', sellerProfileId);
    console.log('📝 Criado por:', existingTable.created_by);
    
    // Verificar permissões antes de tentar atualizar
    // Permitir edição se: created_by é null (tabela padrão) OU created_by é o seller_profile.id do usuário atual
    const canEdit = !existingTable.created_by || existingTable.created_by === sellerProfileId;
    
    if (!canEdit) {
      throw new Error('Esta tabela foi criada por outro usuário. Você só pode editar tabelas que você criou ou tabelas padrão do sistema.');
    }

    console.log('🔄 Executando UPDATE com dados:', cleanUpdates);
    console.log('🔍 Condições de UPDATE:', {
      tableId: id,
      hasCreatedBy: !!existingTable.created_by,
      createdBy: existingTable.created_by,
      sellerProfileId: sellerProfileId,
      canEdit: canEdit
    });

    // Tentar atualizar com filtro adicional para garantir que a política RLS permita
    // Adicionar filtro de created_by na query para ajudar a política RLS
    let updateQuery = supabase
      .from('category_size_tables')
      .update(cleanUpdates)
      .eq('id', id);

    // Se a tabela tem created_by, adicionar filtro para garantir que a política RLS permita
    // Isso ajuda a política RLS a identificar corretamente a linha a ser atualizada
    if (existingTable.created_by) {
      console.log('🔒 Adicionando filtro created_by:', existingTable.created_by);
      updateQuery = updateQuery.eq('created_by', existingTable.created_by);
    } else {
      // Se created_by é null, não adicionar filtro adicional
      // A política RLS deve permitir UPDATE de tabelas padrão (created_by is null)
      console.log('🔓 Tabela padrão (created_by é null), sem filtro adicional');
    }

    const { data, error, count } = await updateQuery
      .select('*')
      .maybeSingle();
    
    console.log('📊 Resultado do UPDATE:', { data: !!data, error: !!error, count });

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
          // Log detalhado dos dados de sizes antes de atualizar
          console.log('📏 [subcategory] Dados de sizes recebidos:', JSON.stringify(value, null, 2));
          console.log('📏 [subcategory] Quantidade de tamanhos:', value.length);
          value.forEach((size, index) => {
            console.log(`📏 [subcategory] Tamanho ${index + 1}:`, {
              size: size.size,
              bust_min: size.bust_min,
              bust_max: size.bust_max,
              waist_min: size.waist_min,
              waist_max: size.waist_max,
              hips_min: size.hips_min,
              hips_max: size.hips_max,
              length_min: size.length_min,
              length_max: size.length_max,
              sleeve_min: size.sleeve_min,
              sleeve_max: size.sleeve_max,
              measurements: size.measurements
            });
          });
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
    
    console.log('📋 Tabela encontrada:', existingTable);
    console.log('🔄 Tentando atualizar subcategoria:', { id, cleanUpdates });

    // Obter usuário atual e seller_profile para verificar permissões
    const { data: { user } } = await supabase.auth.getUser();
    
    // Buscar seller_profile.id do usuário atual
    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      sellerProfileId = sellerProfile?.id || null;
    }
    
    console.log('👤 Usuário atual:', user?.id);
    console.log('🏪 Seller Profile ID:', sellerProfileId);
    console.log('📝 Criado por:', existingTable.created_by);
    
    // Verificar permissões antes de tentar atualizar
    // Permitir edição se: created_by é null (tabela padrão) OU created_by é o seller_profile.id do usuário atual
    const canEdit = !existingTable.created_by || existingTable.created_by === sellerProfileId;
    
    if (!canEdit) {
      throw new Error('Esta tabela foi criada por outro usuário. Você só pode editar tabelas que você criou ou tabelas padrão do sistema.');
    }

    console.log('🔄 Executando UPDATE com dados:', cleanUpdates);
    console.log('🔍 [subcategory] Campo sizes em cleanUpdates:', {
      hasSizes: 'sizes' in cleanUpdates,
      sizesValue: cleanUpdates.sizes,
      sizesType: typeof cleanUpdates.sizes,
      sizesIsArray: Array.isArray(cleanUpdates.sizes),
      sizesLength: Array.isArray(cleanUpdates.sizes) ? cleanUpdates.sizes.length : 'N/A'
    });
    if ('sizes' in cleanUpdates && Array.isArray(cleanUpdates.sizes)) {
      console.log('🔍 [subcategory] Conteúdo completo de sizes:', JSON.stringify(cleanUpdates.sizes, null, 2));
    }
    console.log('🔍 Condições de UPDATE:', {
      tableId: id,
      hasCreatedBy: !!existingTable.created_by,
      createdBy: existingTable.created_by,
      sellerProfileId: sellerProfileId,
      canEdit: canEdit
    });

    // Tentar atualizar com filtro adicional para garantir que a política RLS permita
    // Adicionar filtro de created_by na query para ajudar a política RLS
    let updateQuery = supabase
      .from('subcategory_size_tables')
      .update(cleanUpdates)
      .eq('id', id);

    // Se a tabela tem created_by, adicionar filtro para garantir que a política RLS permita
    // Isso ajuda a política RLS a identificar corretamente a linha a ser atualizada
    if (existingTable.created_by) {
      console.log('🔒 Adicionando filtro created_by:', existingTable.created_by);
      updateQuery = updateQuery.eq('created_by', existingTable.created_by);
    } else {
      // Se created_by é null, não adicionar filtro adicional
      // A política RLS deve permitir UPDATE de tabelas padrão (created_by is null)
      console.log('🔓 Tabela padrão (created_by é null), sem filtro adicional');
    }

    const { data, error, count } = await updateQuery
      .select('*')
      .maybeSingle();
    
    console.log('📊 [subcategory] Resultado do UPDATE:', { data: !!data, error: !!error, count });
    
    // Log detalhado dos dados retornados após UPDATE
    if (data) {
      console.log('✅ [subcategory] Dados retornados após UPDATE:');
      console.log('📏 [subcategory] Sizes após UPDATE:', JSON.stringify(data.sizes, null, 2));
      if (data.sizes && Array.isArray(data.sizes)) {
        data.sizes.forEach((size: any, index: number) => {
          console.log(`📏 [subcategory] Tamanho ${index + 1} após UPDATE:`, {
            size: size.size,
            bust_min: size.bust_min,
            bust_max: size.bust_max,
            waist_min: size.waist_min,
            waist_max: size.waist_max,
            measurements: size.measurements
          });
        });
      }
    }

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
  // Iniciando deleção de tabela de categoria
  
  try {
    // Obter usuário atual e seller_profile primeiro para logs
    const { data: { user } } = await supabase.auth.getUser();
    console.log('👤 Usuário autenticado:', user?.id);
    
    // Buscar seller_profile.id do usuário atual
    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (profileError) {
        console.error('Erro ao buscar seller_profile:', profileError);
      }
      
      sellerProfileId = sellerProfile?.id || null;
      console.log('🏪 Seller Profile ID:', sellerProfileId);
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
    console.log('🔍 Verificando tabela e permissões...');
    const { data: existingTable, error: tableError } = await supabase
      .from('category_size_tables')
      .select('id, created_by')
      .eq('id', id)
      .maybeSingle();

    if (tableError) {
      console.error('❌ Erro ao verificar tabela:', tableError);
      throw new Error(`Erro ao verificar tabela: ${tableError.message}`);
    }

    if (!existingTable) {
      console.error('❌ Tabela não encontrada');
      throw new Error('Tabela não encontrada. Ela pode ter sido deletada.');
    }

    console.log('📋 Tabela encontrada:', {
      id: existingTable.id,
      created_by: existingTable.created_by,
      sellerProfileId: sellerProfileId
    });

    // Verificar permissões: só pode deletar se criou a tabela (created_by não é null e é igual ao seller_profile.id)
    // Não permitir deletar tabelas padrão (created_by é null)
    if (!existingTable.created_by) {
      console.warn('⚠️ Tentativa de deletar tabela padrão do sistema');
      throw new Error('Não é possível deletar tabelas padrão do sistema.');
    }

    if (existingTable.created_by !== sellerProfileId) {
      console.warn('⚠️ Tentativa de deletar tabela de outro vendedor:', {
        created_by: existingTable.created_by,
        sellerProfileId: sellerProfileId
      });
      throw new Error('Você só pode deletar tabelas que você criou.');
    }

    console.log('✅ Permissões verificadas. Deletando tabela...');

    // Deletar a tabela
    console.log('🗑️ Executando DELETE no banco de dados...');
    const { data, error, count } = await supabase
      .from('category_size_tables')
      .delete()
      .eq('id', id)
      .select();

    if (error) {
      console.error('❌ Erro ao deletar tabela de categoria:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', error.details);
      console.error('Error hint:', error.hint);
      
      // Tratar erro de foreign key constraint
      if (error.code === '23503' || error.message?.includes('foreign key') || error.message?.includes('constraint')) {
        throw new Error(
          'Não é possível deletar esta tabela porque ela está sendo referenciada por outros dados no banco. ' +
          'Remova todas as referências antes de tentar deletar novamente.'
        );
      }
      
      // Tratar erro de RLS (Row Level Security)
      if (error.code === 'PGRST301' || error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('RLS')) {
        throw new Error(
          'Erro de permissão: As políticas de segurança do banco de dados (RLS) estão impedindo a deleção. ' +
          'Verifique se você tem permissão para deletar esta tabela.'
        );
      }
      
      // Tratar erro genérico do Supabase
      if (error.code === 'PGRST116') {
        throw new Error('Nenhuma linha foi deletada. Verifique se a tabela existe e se você tem permissão para deletá-la.');
      }
      
      throw new Error(error.message || 'Erro desconhecido ao deletar tabela');
    }

    // Verificar se realmente deletou
    console.log('📊 Resultado do DELETE:', { data, count, dataLength: data?.length });
    
    if (!data || data.length === 0) {
      console.error('❌ NENHUMA LINHA FOI DELETADA! Verificando se a tabela ainda existe...');
      
      // Verificar se a tabela ainda existe
      const { data: stillExists } = await supabase
        .from('category_size_tables')
        .select('id')
        .eq('id', id)
        .maybeSingle();
      
      if (stillExists) {
        console.error('❌ A TABELA AINDA EXISTE NO BANCO! Isso indica problema de RLS ou permissão.');
        throw new Error(
          'A deleção não foi executada. A tabela ainda existe no banco de dados. ' +
          'Isso geralmente indica um problema com as políticas RLS (Row Level Security). ' +
          'Verifique as políticas de DELETE na tabela category_size_tables.'
        );
      } else {
        console.log('✅ Tabela não existe mais (deletada com sucesso)');
      }
    } else {
      console.log('✅ Tabela deletada com sucesso:', data);
    }
  } catch (error) {
    console.error('❌ Erro ao deletar tabela de categoria:', error);
    throw error;
  }
}

// Função para deletar tabela de subcategoria
export async function deleteSubcategorySizeTable(id: string): Promise<void> {
  // Iniciando deleção de tabela de subcategoria
  
  try {
    // Obter usuário atual e seller_profile primeiro para logs
    const { data: { user } } = await supabase.auth.getUser();
    console.log('👤 Usuário autenticado:', user?.id);
    
    // Buscar seller_profile.id do usuário atual
    let sellerProfileId: string | null = null;
    if (user?.id) {
      const { data: sellerProfile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();
      
      if (profileError) {
        console.error('Erro ao buscar seller_profile:', profileError);
      }
      
      sellerProfileId = sellerProfile?.id || null;
      console.log('🏪 Seller Profile ID:', sellerProfileId);
    }

    // Verificar se há produtos usando esta tabela (em products e product_inventory)
    const { data: productsUsingTable, error: checkError } = await supabase
      .from('products')
      .select('id, name')
      .eq('subcategory_size_chart_id', id)
      .limit(10);

    if (checkError) {
      throw new Error(`Erro ao verificar produtos: ${checkError.message}`);
    }

    // Também verificar no inventory
    const { data: inventoryUsingTable, error: inventoryCheckError } = await supabase
      .from('product_inventory')
      .select('product_id, products!inner(id, name)')
      .eq('subcategory_size_table_id', id)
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
    console.log('🔍 Verificando tabela e permissões...');
    const { data: existingTable, error: tableError } = await supabase
      .from('subcategory_size_tables')
      .select('id, created_by')
      .eq('id', id)
      .maybeSingle();

    if (tableError) {
      console.error('❌ Erro ao verificar tabela:', tableError);
      throw new Error(`Erro ao verificar tabela: ${tableError.message}`);
    }

    if (!existingTable) {
      console.error('❌ Tabela não encontrada');
      throw new Error('Tabela não encontrada. Ela pode ter sido deletada.');
    }

    console.log('📋 Tabela encontrada:', {
      id: existingTable.id,
      created_by: existingTable.created_by,
      sellerProfileId: sellerProfileId
    });

    // Verificar permissões: só pode deletar se criou a tabela (created_by não é null e é igual ao seller_profile.id)
    // Não permitir deletar tabelas padrão (created_by é null)
    if (!existingTable.created_by) {
      console.warn('⚠️ Tentativa de deletar tabela padrão do sistema');
      throw new Error('Não é possível deletar tabelas padrão do sistema.');
    }

    if (existingTable.created_by !== sellerProfileId) {
      console.warn('⚠️ Tentativa de deletar tabela de outro vendedor:', {
        created_by: existingTable.created_by,
        sellerProfileId: sellerProfileId
      });
      throw new Error('Você só pode deletar tabelas que você criou.');
    }

    console.log('✅ Permissões verificadas. Deletando tabela...');

    // Deletar a tabela
    console.log('🗑️ Executando DELETE no banco de dados...');
    const { data, error, count } = await supabase
      .from('subcategory_size_tables')
      .delete()
      .eq('id', id)
      .select();

    if (error) {
      console.error('❌ Erro ao deletar tabela de subcategoria:', error);
      console.error('Error code:', error.code);
      console.error('Error message:', error.message);
      console.error('Error details:', error.details);
      console.error('Error hint:', error.hint);
      
      // Tratar erro de foreign key constraint
      if (error.code === '23503' || error.message?.includes('foreign key') || error.message?.includes('constraint')) {
        throw new Error(
          'Não é possível deletar esta tabela porque ela está sendo referenciada por outros dados no banco. ' +
          'Remova todas as referências antes de tentar deletar novamente.'
        );
      }
      
      // Tratar erro de RLS (Row Level Security)
      if (error.code === 'PGRST301' || error.code === '42501' || error.message?.includes('permission denied') || error.message?.includes('RLS')) {
        throw new Error(
          'Erro de permissão: As políticas de segurança do banco de dados (RLS) estão impedindo a deleção. ' +
          'Verifique se você tem permissão para deletar esta tabela.'
        );
      }
      
      // Tratar erro genérico do Supabase
      if (error.code === 'PGRST116') {
        throw new Error('Nenhuma linha foi deletada. Verifique se a tabela existe e se você tem permissão para deletá-la.');
      }
      
      throw new Error(error.message || 'Erro desconhecido ao deletar tabela');
    }

    // Verificar se realmente deletou
    console.log('📊 Resultado do DELETE:', { data, count, dataLength: data?.length });
    
    if (!data || data.length === 0) {
      console.error('❌ NENHUMA LINHA FOI DELETADA! Verificando se a tabela ainda existe...');
      
      // Verificar se a tabela ainda existe
      const { data: stillExists } = await supabase
        .from('subcategory_size_tables')
        .select('id')
        .eq('id', id)
        .maybeSingle();
      
      if (stillExists) {
        console.error('❌ A TABELA AINDA EXISTE NO BANCO! Isso indica problema de RLS ou permissão.');
        throw new Error(
          'A deleção não foi executada. A tabela ainda existe no banco de dados. ' +
          'Isso geralmente indica um problema com as políticas RLS (Row Level Security). ' +
          'Verifique as políticas de DELETE na tabela subcategory_size_tables.'
        );
      } else {
        console.log('✅ Tabela não existe mais (deletada com sucesso)');
      }
    } else {
      console.log('✅ Tabela deletada com sucesso:', data);
    }
  } catch (error) {
    console.error('❌ Erro ao deletar tabela de subcategoria:', error);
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
