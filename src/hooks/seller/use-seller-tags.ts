import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuthSupabase } from '../auth/use-auth-supabase';

export interface SellerTag {
  id: string;
  label: string;
  value: string;
  color: string;
  background_color: string;
}

export interface SellerTagWithDetails extends SellerTag {
  isSelected: boolean;
}

export function useSellerTags() {
  const { user } = useAuthSupabase();
  const [tags, setTags] = useState<SellerTag[]>([]);
  const [sellerTags, setSellerTags] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingTags, setIsLoadingTags] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Função para refetch das tags do vendedor
  const refetchSellerTags = useCallback(async () => {
    if (!user) return;

    try {
      setIsLoadingTags(true);

      // Buscar o perfil do vendedor
      const { data: profile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (profileError || !profile) {
        console.log('Perfil do vendedor não encontrado');
        setSellerTags([]);
        return;
      }

      // Buscar tags do vendedor
      const { data: tagsData, error: tagsError } = await supabase
        .from('seller_profile_tags')
        .select('tag_value')
        .eq('seller_profile_id', profile.id);

      if (tagsError) {
        console.error('Erro ao buscar tags do vendedor:', tagsError);
        setSellerTags([]);
        return;
      }

      const tagValues = tagsData?.map(tag => tag.tag_value) || [];
      console.log('🔄 Tags do vendedor recarregadas:', tagValues);
      setSellerTags(tagValues);
    } catch (err) {
      console.error('Erro ao buscar tags do vendedor:', err);
      setSellerTags([]);
    } finally {
      setIsLoadingTags(false);
    }
  }, [user]);

  // Buscar todas as tags disponíveis
  useEffect(() => {
    const fetchTags = async () => {
      try {
        setIsLoading(true);
        setError(null);

        const { data, error: tagsError } = await supabase
          .from('seller_tags')
          .select('id, label, value, color, background_color')
          .order('label');

        if (tagsError) {
          throw tagsError;
        }

        setTags(data || []);
      } catch (err) {
        console.error('Erro ao buscar seller_tags:', err);
        setError(err instanceof Error ? err : new Error('Erro desconhecido'));
      } finally {
        setIsLoading(false);
      }
    };

    fetchTags();
  }, []);

  // Buscar tags do vendedor atual
  useEffect(() => {
    refetchSellerTags();
  }, [refetchSellerTags]);

  // Função para obter tags com detalhes (selecionadas ou não)
  const getSellerTagsWithDetails = (): SellerTagWithDetails[] => {
    return tags.map(tag => ({
      ...tag,
      isSelected: sellerTags.includes(tag.value)
    }));
  };

  // Função para adicionar tag
  const addTag = async (tagValue: string, callbacks?: { onSuccess?: () => void; onError?: (error: any) => void }): Promise<void> => {
    if (!user) {
      const error = new Error('Usuário não autenticado');
      callbacks?.onError?.(error);
      throw error;
    }

    try {
      console.log('🔄 Adicionando tag:', tagValue);
      
      // Buscar perfil do vendedor
      const { data: profile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (profileError || !profile) {
        throw new Error('Perfil do vendedor não encontrado');
      }

      // Verificar se já tem 3 tags
      if (sellerTags.length >= 3) {
        throw new Error('Máximo de 3 tags permitidas');
      }

      // Verificar se a tag já está selecionada
      if (sellerTags.includes(tagValue)) {
        throw new Error('Tag já está selecionada');
      }

      // Adicionar tag
      const { error: addError } = await supabase
        .from('seller_profile_tags')
        .insert({
          seller_profile_id: profile.id,
          tag_value: tagValue
        });

      if (addError) {
        console.error('❌ Erro ao inserir tag no banco:', addError);
        throw addError;
      }

      // Atualizar estado local e refetch para garantir sincronização
      await refetchSellerTags();
      
      callbacks?.onSuccess?.();
    } catch (error) {
      console.error('❌ Erro ao adicionar tag:', error);
      callbacks?.onError?.(error);
      throw error;
    }
  };

  // Função para remover tag
  const removeTag = async (tagValue: string, callbacks?: { onSuccess?: () => void; onError?: (error: any) => void }): Promise<void> => {
    if (!user) {
      const error = new Error('Usuário não autenticado');
      callbacks?.onError?.(error);
      throw error;
    }

    try {
      console.log('🔄 Removendo tag:', tagValue);
      
      // Buscar perfil do vendedor
      const { data: profile, error: profileError } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (profileError || !profile) {
        throw new Error('Perfil do vendedor não encontrado');
      }

      // Remover tag
      const { error: removeError } = await supabase
        .from('seller_profile_tags')
        .delete()
        .eq('seller_profile_id', profile.id)
        .eq('tag_value', tagValue);

      if (removeError) {
        console.error('❌ Erro ao remover tag do banco:', removeError);
        throw removeError;
      }

      // Atualizar estado local e refetch para garantir sincronização
      await refetchSellerTags();
      
      callbacks?.onSuccess?.();
    } catch (error) {
      console.error('❌ Erro ao remover tag:', error);
      callbacks?.onError?.(error);
      throw error;
    }
  };

  return {
    // Dados básicos
    tags,
    availableTags: tags,
    sellerTags,
    isLoading,
    isLoadingTags,
    error,
    
    // Funções
    getSellerTagsWithDetails,
    addTag,
    removeTag,
    refetchSellerTags,
  };
}