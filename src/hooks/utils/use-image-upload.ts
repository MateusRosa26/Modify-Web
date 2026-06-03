// apps/mobile/hooks/use-image-upload.ts
// Hook universal de upload de imagens com compressão WebP

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { useAuthSupabase } from '@hooks/auth/use-auth-supabase';
import {
  compressImage,
  generateThumbnails,
  getFileSize,
  generateFileHash,
  generateSecurityHash,
  validateImageFile,
  type ImageType
} from '@utils/image-compression';
import { isHeicFile, convertHeicToJpeg } from '@utils/heic-conversion';

const checkRateLimit = async (_userId: string, _userType: string): Promise<{ allowed: boolean; resetTime?: number }> => {
  // Implementação simples - sempre permite
  return { allowed: true };
};

const generateSecureFileName = (_userId: string, area: string, imageType: string, timestamp: number, fileHash: string): string => {
  return `${_userId}_${area}_${imageType}_${timestamp}_${fileHash}.webp`;
};

const generateStoragePath = (userType: string, userId: string, area: string, entityId?: string): string => {
  return `${userType}/${userId}/${area}/${entityId || 'default'}`;
};

const logImageAction = async (_userId: string, action: string, details: any): Promise<void> => {
  console.log(`Image action: ${action}`, details);
};

type UserType = 'seller' | 'user' | 'admin';
type ImageArea = 'product' | 'profile' | 'review' | 'banner' | 'branding' | 'cards';

// Interface para configuração do upload
export interface UseImageUploadConfig {
  userType: UserType;
  area: ImageArea;
  entityId?: string;
  maxImages?: number;
  allowedTypes?: string[];
  maxFileSize?: number;
  compressionLevel?: 'high' | 'medium' | 'low';
  securityLevel?: 'high' | 'medium' | 'low';
  bucket?: 'images' | 'review-media';
  skipAuditRow?: boolean;
}

// Interface para resultado do upload
export interface ImageUploadResult {
  success: boolean;
  image?: ImageUpload;
  errors: string[];
  warnings: string[];
  compressionStats?: {
    originalSize: number;
    compressedSize: number;
    compressionRatio: number;
    processingTime: number;
  };
  securityHash?: string;
  processingTime: number;
}

// Interface para imagem carregada
export interface ImageUpload {
  id: string;
  userId: string;
  userType: UserType;
  area: ImageArea;
  entityId?: string;
  imageType: ImageType;
  originalUrl: string;
  webpUrl: string;
  thumbnailUrls: Record<string, string>;
  fileHash: string;
  securityHash: string;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number;
  width: number;
  height: number;
  format: string;
  quality: number;
  isPublic: boolean;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

// Interface para erro de validação
export interface ValidationError {
  field: string;
  message: string;
  code: string;
}

// Hook principal de upload de imagens
export function useImageUpload(config: UseImageUploadConfig) {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // Mutation para upload de imagem
  const uploadImage = useMutation({
    mutationFn: async (inputFile: File): Promise<ImageUploadResult> => {
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      const startTime = Date.now();
      const errors: string[] = [];
      const warnings: string[] = [];

      try {
        setIsUploading(true);
        setUploadProgress(5);

        // 0. Converter HEIC/HEIF (iPhone) para JPEG antes de validar
        let file = inputFile;
        if (isHeicFile(inputFile)) {
          try {
            file = await convertHeicToJpeg(inputFile);
          } catch (heicErr) {
            console.error('Falha na conversão HEIC:', heicErr);
            return {
              success: false,
              errors: ['Não foi possível processar a foto do iPhone (HEIC). Exporte como JPEG nas configurações da Câmera (Configurações → Câmera → Formatos → Mais Compatível).'],
              warnings: [],
              processingTime: Date.now() - startTime,
            };
          }
        }
        setUploadProgress(10);

        // 1. Validar arquivo
        if (!validateImageFile(file)) {
          return {
            success: false,
            errors: ['Tipo de arquivo não suportado. Use JPEG, PNG, WebP ou GIF.'],
            warnings: [],
            processingTime: Date.now() - startTime,
          };
        }
        setUploadProgress(20);

        // 2. Verificar rate limiting
        const rateLimit = await checkRateLimit(user.id, config.userType);
        if (!rateLimit.allowed) {
          return {
            success: false,
            errors: [`Rate limit excedido. Tente novamente em ${Math.ceil((rateLimit.resetTime! - Date.now()) / 1000)} segundos`],
            warnings,
            processingTime: Date.now() - startTime,
          };
        }

        setUploadProgress(30);

        // 3. Gerar hashes de segurança
        const fileHash = await generateFileHash(file);
        const timestamp = Date.now();
        const securityHash = await generateSecurityHash(user.id, timestamp, fileHash);

        setUploadProgress(40);

        // 4. Determinar tipo de imagem baseado na área
        const imageType = getImageTypeFromArea(config.area);
        
        // 5. Comprimir imagem
        const compressedImage = await compressImage(file, imageType);
        const originalSize = getFileSize(file);
        const compressedSize = compressedImage.size;

        setUploadProgress(60);

        // 6. Gerar thumbnails
        const thumbnails = await generateThumbnails(file, ['small', 'medium', 'micro']);

        setUploadProgress(70);

        // 7. Gerar nome e caminho do arquivo
        const fileName = generateSecureFileName(user.id, config.area, imageType, timestamp, fileHash);
        const storagePath = generateStoragePath(config.userType, user.id, config.area, config.entityId);
        const fullPath = `${storagePath}/${fileName}`;

        // 8. Converter URL de blob para File
        const compressedFile = await fetch(compressedImage.uri).then(r => r.blob());
        
        // 9. Upload para Supabase Storage
        const { error: uploadError } = await supabase.storage
          .from(config.bucket ?? 'images')
          .upload(fullPath, compressedFile, {
            cacheControl: '31536000',
            upsert: false,
          });

        if (uploadError) {
          throw new Error(`Erro no upload: ${uploadError.message}`);
        }

        setUploadProgress(80);

        // 9. Obter URLs públicas
        const { data: { publicUrl } } = supabase.storage
          .from(config.bucket ?? 'images')
          .getPublicUrl(fullPath);

        // 10. Gerar URLs dos thumbnails
        const thumbnailUrls: Record<string, string> = {};
        for (const [size, thumbnail] of Object.entries(thumbnails)) {
          if (thumbnail) {
            const thumbPath = `${storagePath}/thumb_${size}_${fileName}`;
            const thumbFile = await fetch(thumbnail.uri).then(r => r.blob());
            const { error: thumbError } = await supabase.storage
              .from(config.bucket ?? 'images')
              .upload(thumbPath, thumbFile, {
                cacheControl: '31536000',
                upsert: false,
              });
            
            if (!thumbError) {
              const { data: { publicUrl: thumbUrl } } = supabase.storage
                .from(config.bucket ?? 'images')
                .getPublicUrl(thumbPath);
              thumbnailUrls[size] = thumbUrl;
            }
          }
        }

        setUploadProgress(90);

        // 11. Salvar no banco de dados (ou sintetizar dados transientes)
        let imageData: {
          id: string;
          user_id: string;
          user_type: UserType;
          area: ImageArea;
          entity_id: string | undefined;
          image_type: ImageType;
          original_url: string;
          webp_url: string;
          thumbnail_urls: Record<string, string>;
          file_hash: string;
          security_hash: string;
          original_size: number;
          compressed_size: number;
          compression_ratio: number;
          width: number;
          height: number;
          format: string;
          quality: number;
          is_public: boolean;
          is_active: boolean;
          display_order: number;
          created_at: string;
          updated_at: string;
        };

        if (config.skipAuditRow) {
          imageData = {
            id: `transient_${timestamp}`,
            user_id: user.id,
            user_type: config.userType,
            area: config.area,
            entity_id: config.entityId,
            image_type: imageType,
            original_url: publicUrl,
            webp_url: publicUrl,
            thumbnail_urls: thumbnailUrls,
            file_hash: fileHash,
            security_hash: securityHash,
            original_size: originalSize,
            compressed_size: compressedSize,
            compression_ratio: compressedSize / originalSize,
            width: compressedImage.width,
            height: compressedImage.height,
            format: compressedImage.format,
            quality: compressedImage.quality,
            is_public: true,
            is_active: true,
            display_order: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
        } else {
          const { data: dbData, error: dbError } = await supabase
            .from('image_uploads')
            .insert({
              user_id: user.id,
              user_type: config.userType,
              area: config.area,
              entity_id: config.entityId,
              image_type: imageType,
              original_url: publicUrl,
              webp_url: publicUrl,
              thumbnail_urls: thumbnailUrls,
              file_hash: fileHash,
              security_hash: securityHash,
              original_size: originalSize,
              compressed_size: compressedSize,
              compression_ratio: compressedSize / originalSize,
              processing_time_ms: compressedImage.processingTime,
              width: compressedImage.width,
              height: compressedImage.height,
              format: compressedImage.format,
              quality: compressedImage.quality,
              is_public: config.area === 'product', // Produtos são públicos
              is_active: true,
              display_order: 0,
            })
            .select()
            .single();

          if (dbError) {
            throw new Error(`Erro ao salvar no banco: ${dbError.message}`);
          }

          imageData = dbData as typeof imageData;
        }

        setUploadProgress(100);

        // 12. Registrar auditoria (apenas quando há linha real no image_uploads)
        if (!config.skipAuditRow) {
          await logImageAction(imageData.id, 'upload', {
            area: config.area,
            imageType,
            originalSize,
            compressedSize,
            compressionRatio: compressedSize / originalSize,
          });
        }

        // 13. Invalidar cache
        queryClient.invalidateQueries({ queryKey: ['images', user.id, config.area] });

        const processingTime = Date.now() - startTime;

        return {
          success: true,
          image: {
            id: imageData.id,
            userId: imageData.user_id,
            userType: imageData.user_type,
            area: imageData.area,
            entityId: imageData.entity_id,
            imageType: imageData.image_type,
            originalUrl: imageData.original_url,
            webpUrl: imageData.webp_url,
            thumbnailUrls: imageData.thumbnail_urls,
            fileHash: imageData.file_hash,
            securityHash: imageData.security_hash,
            originalSize: imageData.original_size,
            compressedSize: imageData.compressed_size,
            compressionRatio: imageData.compression_ratio,
            width: imageData.width,
            height: imageData.height,
            format: imageData.format,
            quality: imageData.quality,
            isPublic: imageData.is_public,
            isActive: imageData.is_active,
            displayOrder: imageData.display_order,
            createdAt: imageData.created_at,
            updatedAt: imageData.updated_at,
          },
          errors,
          warnings,
          compressionStats: {
            originalSize,
            compressedSize,
            compressionRatio: compressedSize / originalSize,
            processingTime: compressedImage.processingTime,
          },
          securityHash,
          processingTime,
        };

      } catch (error) {
        console.error('Erro no upload da imagem:', error);
        return {
          success: false,
          errors: [error instanceof Error ? error.message : 'Erro desconhecido'],
          warnings,
          processingTime: Date.now() - startTime,
        };
      } finally {
        setIsUploading(false);
        setUploadProgress(0);
      }
    },
  });

  // Função para determinar tipo de imagem baseado na área
  function getImageTypeFromArea(area: ImageArea): ImageType {
    const typeMap: Record<ImageArea, ImageType> = {
      profile: 'seller_avatar',
      product: 'product_main',
      review: 'review_image',
      banner: 'admin_banner',
      branding: 'admin_logo',
      cards: 'admin_card',
    };

    return typeMap[area] ?? 'product_main';
  }

  // Função para deletar imagem
  const deleteImage = useMutation({
    mutationFn: async (imageId: string): Promise<void> => {
      if (!user) {
        throw new Error('Usuário não autenticado');
      }

      // Buscar dados da imagem
      const { data: imageData, error: fetchError } = await supabase
        .from('image_uploads')
        .select('*')
        .eq('id', imageId)
        .eq('user_id', user.id)
        .single();

      if (fetchError || !imageData) {
        throw new Error('Imagem não encontrada');
      }

      // Deletar do storage
      const { error: storageError } = await supabase.storage
        .from(config.bucket ?? 'images')
        .remove([imageData.webp_url]);

      if (storageError) {
        console.warn('Erro ao deletar do storage:', storageError);
      }

      // Deletar thumbnails
      const thumbnailPaths = Object.values(imageData.thumbnail_urls || {}) as string[];
      if (thumbnailPaths.length > 0) {
        await supabase.storage
          .from(config.bucket ?? 'images')
          .remove(thumbnailPaths);
      }

      // Deletar do banco
      const { error: dbError } = await supabase
        .from('image_uploads')
        .delete()
        .eq('id', imageId);

      if (dbError) {
        throw new Error(`Erro ao deletar: ${dbError.message}`);
      }

      // Registrar auditoria
      await logImageAction(imageId, 'delete', user.id);

      // Invalidar cache
      queryClient.invalidateQueries({ queryKey: ['images', user.id, config.area] });
    },
  });

  return {
    uploadImage: uploadImage.mutateAsync,
    deleteImage: deleteImage.mutateAsync,
    isUploading,
    uploadProgress,
    isDeleting: deleteImage.isPending,
    error: uploadImage.error || deleteImage.error,
  };
}
