// apps/mobile/hooks/use-seller-product-images.ts
// Hook específico para upload de imagens de produtos do vendedor

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import { useImageUpload } from '@hooks/utils/use-image-upload';

// Interface para imagem de produto
export interface ProductImage {
  id: string;
  productId: string;
  type: 'main' | 'gallery';
  originalUrl: string;
  webpUrl: string;
  thumbnailUrls: Record<string, string>;
  width: number;
  height: number;
  size: number;
  compressionRatio: number;
  isPrimary: boolean;
  displayOrder: number;
  createdAt: string;
}

// Interface para resultado de upload de produto
export interface ProductImageUploadResult {
  success: boolean;
  images: ProductImage[];
  errors: string[];
  warnings: string[];
  compressionStats?: {
    totalOriginalSize: number;
    totalCompressedSize: number;
    averageCompressionRatio: number;
    processingTime: number;
  };
}

// Hook para gerenciar imagens de produtos do vendedor
export function useSellerProductImages(productId?: string) {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();
  
  // Configuração do hook universal
  const imageUpload = useImageUpload({
    userType: 'seller',
    area: 'product',
    entityId: productId,
    maxImages: 10, // Máximo 10 imagens por produto
    compressionLevel: 'high',
    securityLevel: 'high',
  });

  // Buscar imagens do produto
  const { data: productImages = [], isLoading, error } = useQuery({
    queryKey: ['seller-product-images', user?.id, productId],
    queryFn: async (): Promise<ProductImage[]> => {
      if (!user?.id || !productId) return [];

      const { data, error } = await supabase
        .from('image_uploads')
        .select('*')
        .eq('user_id', user.id)
        .eq('user_type', 'seller')
        .eq('area', 'product')
        .eq('entity_id', productId)
        .eq('is_active', true)
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true });

      if (error) {
        console.error('Erro ao buscar imagens do produto:', error);
        throw error;
      }

      return (data || []).map(img => ({
        id: img.id,
        productId: img.entity_id,
        type: img.image_type as 'main' | 'gallery',
        originalUrl: img.original_url,
        webpUrl: img.webp_url,
        thumbnailUrls: img.thumbnail_urls || {},
        width: img.width,
        height: img.height,
        size: img.compressed_size,
        compressionRatio: img.compression_ratio,
        isPrimary: img.display_order === 0,
        displayOrder: img.display_order,
        createdAt: img.created_at,
      }));
    },
    enabled: !!user && !!productId,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Upload de imagem principal
  const uploadMainImage = useMutation({
    mutationFn: async (file: File): Promise<ProductImage> => {
      if (!user?.id || !productId) {
        throw new Error('Usuário não autenticado ou produto não especificado');
      }

      // Deletar imagem principal existente
      const existingMain = productImages.find(img => img.type === 'main');
      if (existingMain) {
        await imageUpload.deleteImage(existingMain.id);
      }

      // Upload da nova imagem
      const result = await imageUpload.uploadImage(file);
      
      if (!result.success || !result.image) {
        throw new Error(result.errors.join(', '));
      }

      // Atualizar tabela product_images
      const { error: updateError } = await supabase
        .from('product_images')
        .upsert({
          product_id: productId,
          image: result.image.webpUrl,
          image_type: 'MAIN',
          webp_url: result.image.webpUrl,
          thumbnail_urls: result.image.thumbnailUrls,
          compression_ratio: result.image.compressionRatio,
          file_hash: result.image.fileHash,
          security_hash: result.image.securityHash,
          width: result.image.width,
          height: result.image.height,
          file_size: result.image.compressedSize,
          is_primary: true,
          order: 0,
        });

      if (updateError) {
        console.error('Erro ao atualizar product_images:', updateError);
      }

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['seller-product-images', user.id, productId] });
      queryClient.invalidateQueries({ queryKey: ['products', productId] });

      return {
        id: result.image.id,
        productId: productId,
        type: 'main',
        originalUrl: result.image.originalUrl,
        webpUrl: result.image.webpUrl,
        thumbnailUrls: result.image.thumbnailUrls,
        width: result.image.width,
        height: result.image.height,
        size: result.image.compressedSize,
        compressionRatio: result.image.compressionRatio,
        isPrimary: true,
        displayOrder: 0,
        createdAt: result.image.createdAt,
      };
    },
  });

  // Upload de imagem da galeria
  const uploadGalleryImage = useMutation({
    mutationFn: async (file: File): Promise<ProductImage> => {
      if (!user?.id || !productId) {
        throw new Error('Usuário não autenticado ou produto não especificado');
      }

      // Upload da nova imagem
      const result = await imageUpload.uploadImage(file);
      
      if (!result.success || !result.image) {
        throw new Error(result.errors.join(', '));
      }

      // Determinar ordem de exibição
      const nextOrder = Math.max(...productImages.map(img => img.displayOrder), -1) + 1;

      // Atualizar tabela product_images
      const { error: updateError } = await supabase
        .from('product_images')
        .insert({
          product_id: productId,
          image: result.image.webpUrl,
          image_type: 'GALLERY',
          webp_url: result.image.webpUrl,
          thumbnail_urls: result.image.thumbnailUrls,
          compression_ratio: result.image.compressionRatio,
          file_hash: result.image.fileHash,
          security_hash: result.image.securityHash,
          width: result.image.width,
          height: result.image.height,
          file_size: result.image.compressedSize,
          is_primary: false,
          order: nextOrder,
        });

      if (updateError) {
        console.error('Erro ao atualizar product_images:', updateError);
      }

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['seller-product-images', user.id, productId] });
      queryClient.invalidateQueries({ queryKey: ['products', productId] });

      return {
        id: result.image.id,
        productId: productId,
        type: 'gallery',
        originalUrl: result.image.originalUrl,
        webpUrl: result.image.webpUrl,
        thumbnailUrls: result.image.thumbnailUrls,
        width: result.image.width,
        height: result.image.height,
        size: result.image.compressedSize,
        compressionRatio: result.image.compressionRatio,
        isPrimary: false,
        displayOrder: nextOrder,
        createdAt: result.image.createdAt,
      };
    },
  });

  // Upload múltiplo de imagens da galeria
  const uploadGalleryImages = useMutation({
    mutationFn: async (files: File[]): Promise<ProductImageUploadResult> => {
      if (!user?.id || !productId) {
        throw new Error('Usuário não autenticado ou produto não especificado');
      }

      const results: ProductImage[] = [];
      const errors: string[] = [];
      const warnings: string[] = [];
      let totalOriginalSize = 0;
      let totalCompressedSize = 0;
      const startTime = Date.now();

      // Upload sequencial para evitar sobrecarga
      for (let i = 0; i < files.length; i++) {
        try {
          const result = await uploadGalleryImage.mutateAsync(files[i]);
          results.push(result);
          totalOriginalSize += result.size / result.compressionRatio;
          totalCompressedSize += result.size;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido';
          errors.push(`Imagem ${i + 1}: ${errorMessage}`);
        }
      }

      const processingTime = Date.now() - startTime;
      const averageCompressionRatio = results.length > 0 
        ? results.reduce((sum, img) => sum + img.compressionRatio, 0) / results.length 
        : 0;

      return {
        success: errors.length === 0,
        images: results,
        errors,
        warnings,
        compressionStats: {
          totalOriginalSize,
          totalCompressedSize,
          averageCompressionRatio,
          processingTime,
        },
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
      const image = productImages.find(img => img.id === imageId);
      if (!image) {
        throw new Error('Imagem não encontrada');
      }

      // Deletar imagem
      await imageUpload.deleteImage(imageId);

      // Deletar da tabela product_images
      const { error: updateError } = await supabase
        .from('product_images')
        .delete()
        .eq('product_id', image.productId)
        .eq('webp_url', image.webpUrl);

      if (updateError) {
        console.error('Erro ao deletar de product_images:', updateError);
      }

      // Reordenar imagens restantes se necessário
      if (image.isPrimary) {
        const remainingImages = productImages.filter(img => img.id !== imageId);
        if (remainingImages.length > 0) {
          // Tornar a primeira imagem restante como principal
          const newMain = remainingImages[0];
          await supabase
            .from('product_images')
            .update({ is_primary: true, order: 0 })
            .eq('product_id', newMain.productId)
            .eq('webp_url', newMain.webpUrl);
        }
      }

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['seller-product-images', user.id, productId] });
      queryClient.invalidateQueries({ queryKey: ['products', productId] });
    },
  });

  // Reordenar imagens
  const reorderImages = useMutation({
    mutationFn: async (imageIds: string[]): Promise<void> => {
      if (!user?.id || !productId) {
        throw new Error('Usuário não autenticado ou produto não especificado');
      }

      // Atualizar ordem das imagens
      for (let i = 0; i < imageIds.length; i++) {
        const { error } = await supabase
          .from('image_uploads')
          .update({ display_order: i })
          .eq('id', imageIds[i])
          .eq('user_id', user.id);

        if (error) {
          console.error('Erro ao reordenar imagem:', error);
        }
      }

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['seller-product-images', user.id, productId] });
    },
  });

  // Obter imagem principal
  const getMainImage = (): ProductImage | null => {
    return productImages.find(img => img.isPrimary) || null;
  };

  // Obter imagens da galeria
  const getGalleryImages = (): ProductImage[] => {
    return productImages.filter(img => !img.isPrimary).sort((a, b) => a.displayOrder - b.displayOrder);
  };

  return {
    // Dados
    productImages,
    mainImage: getMainImage(),
    galleryImages: getGalleryImages(),
    
    // Estados
    isLoading,
    error,
    isUploadingMain: uploadMainImage.isPending,
    isUploadingGallery: uploadGalleryImage.isPending,
    isUploadingMultiple: uploadGalleryImages.isPending,
    isDeleting: deleteImage.isPending,
    isReordering: reorderImages.isPending,
    
    // Ações
    uploadMainImage: uploadMainImage.mutateAsync,
    uploadGalleryImage: uploadGalleryImage.mutateAsync,
    uploadGalleryImages: uploadGalleryImages.mutateAsync,
    deleteImage: deleteImage.mutateAsync,
    reorderImages: reorderImages.mutateAsync,
    
    // Erros
    uploadMainError: uploadMainImage.error,
    uploadGalleryError: uploadGalleryImage.error,
    uploadMultipleError: uploadGalleryImages.error,
    deleteError: deleteImage.error,
    reorderError: reorderImages.error,
  };
}
