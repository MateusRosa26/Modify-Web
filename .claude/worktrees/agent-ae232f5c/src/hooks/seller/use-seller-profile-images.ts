// apps/mobile/hooks/use-seller-profile-images.ts
// Hook específico para upload de imagens do perfil do vendedor

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { useImageUpload } from '@hooks/utils/use-image-upload';
// import type { ImageType } from '../utils/image-compression';

// Interface para imagem do perfil
export interface SellerProfileImage {
  id: string;
  type: 'avatar' | 'cover';
  originalUrl: string;
  webpUrl: string;
  thumbnailUrls: Record<string, string>;
  width: number;
  height: number;
  size: number;
  compressionRatio: number;
  createdAt: string;
}

// Hook para gerenciar imagens do perfil do vendedor
export function useSellerProfileImages() {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();
  
  // Configuração do hook universal
  const imageUpload = useImageUpload({
    userType: 'seller',
    area: 'profile',
    maxImages: 2, // Avatar + Cover
    compressionLevel: 'high',
    securityLevel: 'high',
  });

  // Buscar imagens do perfil
  const { data: profileImages = [], isLoading, error } = useQuery({
    queryKey: ['seller-profile-images', user?.id],
    queryFn: async (): Promise<SellerProfileImage[]> => {
      if (!user?.id) return [];

      const { data, error } = await supabase
        .from('image_uploads')
        .select('*')
        .eq('user_id', user.id)
        .eq('user_type', 'seller')
        .eq('area', 'profile')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Erro ao buscar imagens do perfil:', error);
        throw error;
      }

      return (data || []).map(img => ({
        id: img.id,
        type: img.image_type as 'avatar' | 'cover',
        originalUrl: img.original_url,
        webpUrl: img.webp_url,
        thumbnailUrls: img.thumbnail_urls || {},
        width: img.width,
        height: img.height,
        size: img.compressed_size,
        compressionRatio: img.compression_ratio,
        createdAt: img.created_at,
      }));
    },
    enabled: !!user,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Upload de avatar
  const uploadAvatar = useMutation({
    mutationFn: async (file: File): Promise<SellerProfileImage> => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      // Deletar avatar existente
      const existingAvatar = profileImages.find(img => img.type === 'avatar');
      if (existingAvatar) {
        await imageUpload.deleteImage(existingAvatar.id);
      }

      // Upload da nova imagem
      const result = await imageUpload.uploadImage(file);
      
      if (!result.success || !result.image) {
        throw new Error(result.errors.join(', '));
      }

      // Atualizar perfil do vendedor
      const { error: updateError } = await supabase
        .from('seller_profiles')
        .update({
          profile_image: result.image.webpUrl,
          profile_image_webp: result.image.webpUrl,
          profile_image_thumbnails: result.image.thumbnailUrls,
        })
        .eq('user_id', user.id);

      if (updateError) {
        console.error('Erro ao atualizar perfil:', updateError);
        // Não falhar o upload por causa de erro na atualização
      }

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['seller-profile', user.id] });
      queryClient.invalidateQueries({ queryKey: ['seller-profile-images', user.id] });

      return {
        id: result.image.id,
        type: 'avatar',
        originalUrl: result.image.originalUrl,
        webpUrl: result.image.webpUrl,
        thumbnailUrls: result.image.thumbnailUrls,
        width: result.image.width,
        height: result.image.height,
        size: result.image.compressedSize,
        compressionRatio: result.image.compressionRatio,
        createdAt: result.image.createdAt,
      };
    },
  });

  // Upload de cover
  const uploadCover = useMutation({
    mutationFn: async (file: File): Promise<SellerProfileImage> => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      // Deletar cover existente
      const existingCover = profileImages.find(img => img.type === 'cover');
      if (existingCover) {
        await imageUpload.deleteImage(existingCover.id);
      }

      // Upload da nova imagem
      const result = await imageUpload.uploadImage(file);
      
      if (!result.success || !result.image) {
        throw new Error(result.errors.join(', '));
      }

      // Atualizar perfil do vendedor
      const { error: updateError } = await supabase
        .from('seller_profiles')
        .update({
          cover_image: result.image.webpUrl,
          cover_image_webp: result.image.webpUrl,
          cover_image_thumbnails: result.image.thumbnailUrls,
        })
        .eq('user_id', user.id);

      if (updateError) {
        console.error('Erro ao atualizar perfil:', updateError);
        // Não falhar o upload por causa de erro na atualização
      }

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['seller-profile', user.id] });
      queryClient.invalidateQueries({ queryKey: ['seller-profile-images', user.id] });

      return {
        id: result.image.id,
        type: 'cover',
        originalUrl: result.image.originalUrl,
        webpUrl: result.image.webpUrl,
        thumbnailUrls: result.image.thumbnailUrls,
        width: result.image.width,
        height: result.image.height,
        size: result.image.compressedSize,
        compressionRatio: result.image.compressionRatio,
        createdAt: result.image.createdAt,
      };
    },
  });

  // Deletar imagem
  const deleteImage = useMutation({
    mutationFn: async (imageId: string): Promise<void> => {
      if (!user?.id) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar dados da imagem
      const image = profileImages.find(img => img.id === imageId);
      if (!image) {
        throw new Error('Imagem não encontrada');
      }

      // Deletar imagem
      await imageUpload.deleteImage(imageId);

      // Atualizar perfil do vendedor
      const updateData: any = {};
      if (image.type === 'avatar') {
        updateData.profile_image = null;
        updateData.profile_image_webp = null;
        updateData.profile_image_thumbnails = null;
      } else if (image.type === 'cover') {
        updateData.cover_image = null;
        updateData.cover_image_webp = null;
        updateData.cover_image_thumbnails = null;
      }

      const { error: updateError } = await supabase
        .from('seller_profiles')
        .update(updateData)
        .eq('user_id', user.id);

      if (updateError) {
        console.error('Erro ao atualizar perfil:', updateError);
      }

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['seller-profile', user.id] });
      queryClient.invalidateQueries({ queryKey: ['seller-profile-images', user.id] });
    },
  });

  // Obter avatar atual
  const getAvatar = (): SellerProfileImage | null => {
    return profileImages.find(img => img.type === 'avatar') || null;
  };

  // Obter cover atual
  const getCover = (): SellerProfileImage | null => {
    return profileImages.find(img => img.type === 'cover') || null;
  };

  return {
    // Dados
    profileImages,
    avatar: getAvatar(),
    cover: getCover(),
    
    // Estados
    isLoading,
    error,
    isUploadingAvatar: uploadAvatar.isPending,
    isUploadingCover: uploadCover.isPending,
    isDeleting: deleteImage.isPending,
    
    // Ações
    uploadAvatar: uploadAvatar.mutateAsync,
    uploadCover: uploadCover.mutateAsync,
    deleteImage: deleteImage.mutateAsync,
    
    // Erros
    uploadAvatarError: uploadAvatar.error,
    uploadCoverError: uploadCover.error,
    deleteError: deleteImage.error,
  };
}
