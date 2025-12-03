// src/utils/product-image-upload.ts
// Utilitário para upload de imagens de produto após criação

import { supabase } from '../lib/supabase';
import { 
  compressImage, 
  generateThumbnails, 
  getFileSize,
  generateFileHash,
  generateSecurityHash,
  validateImageFile,
  type ImageType 
} from './image-compression';

export interface ProductImageFile {
  id: string; // ID temporário local
  file: File;
  preview: string;
  isMain: boolean;
  colorId?: string;
  colorName?: string;
}

export interface UploadedProductImage {
  id: string;
  file: File;
  preview: string;
  isMain: boolean;
  colorId?: string;
  colorName?: string;
  // Dados do upload real
  imageData?: {
    id: string;
    webpUrl: string;
    thumbnailUrls: Record<string, string>;
    compressedSize: number;
    originalSize: number;
    compressionRatio: number;
  };
}

/**
 * Faz upload das imagens de produto para o Supabase
 * @param images Array de imagens preparadas localmente
 * @param productId ID do produto criado
 * @param sellerId ID do vendedor
 * @returns Array de imagens com dados de upload
 */
export async function uploadProductImages(
  images: ProductImageFile[],
  productId: string,
  sellerId: string
): Promise<UploadedProductImage[]> {
  const uploadedImages: UploadedProductImage[] = [];
  
  // Buscar user_id do seller_profile
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('Usuário não autenticado');
  }
  
  for (const image of images) {
    try {
      console.log(`📸 Fazendo upload da imagem: ${image.file.name}`);
      
      // 1. Validar arquivo
      if (!validateImageFile(image.file)) {
        throw new Error('Tipo de arquivo não suportado');
      }

      // 2. Gerar hashes de segurança
      const fileHash = await generateFileHash(image.file);
      const timestamp = Date.now();
      const securityHash = await generateSecurityHash(user.id, timestamp, fileHash);

      // 3. Comprimir imagem
      const compressedImage = await compressImage(image.file, 'product_main' as ImageType);
      const originalSize = getFileSize(image.file);
      const compressedSize = compressedImage.size;

      // 4. Gerar thumbnails
      const thumbnails = await generateThumbnails(image.file, ['small', 'medium', 'micro']);

      // 5. Gerar nome e caminho do arquivo
      const fileName = generateSecureFileName(user.id, 'products', 'main', timestamp, fileHash);
      const storagePath = `seller/${sellerId}/products/${productId}`;
      const fullPath = `${storagePath}/${fileName}`;

      // 6. Converter URL de blob para Blob
      const compressedFile = await fetch(compressedImage.uri).then(r => r.blob());
      
      // 7. Upload para Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(fullPath, compressedFile, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Erro no upload: ${uploadError.message}`);
      }

      // 8. Obter URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('product-images')
        .getPublicUrl(fullPath);

      // 9. Gerar URLs dos thumbnails
      const thumbnailUrls: Record<string, string> = {};
      for (const [size, thumbnail] of Object.entries(thumbnails)) {
        if (thumbnail) {
          const thumbPath = `${storagePath}/thumb_${size}_${fileName}`;
          const thumbFile = await fetch(thumbnail.uri).then(r => r.blob());
          const { error: thumbError } = await supabase.storage
            .from('product-images')
            .upload(thumbPath, thumbFile, {
              cacheControl: '3600',
              upsert: false,
            });
          
          if (!thumbError) {
            const { data: { publicUrl: thumbUrl } } = supabase.storage
              .from('product-images')
              .getPublicUrl(thumbPath);
            thumbnailUrls[size] = thumbUrl;
          }
        }
      }

      // 10. Salvar no banco de dados
      const { data: imageData, error: dbError } = await supabase
        .from('image_uploads')
        .insert({
          user_id: user.id, // ✅ Usar user.id do auth, não sellerId
          user_type: 'seller',
          area: 'products',
          entity_id: productId, // Agora com ID válido do produto
          image_type: 'main',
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
          is_public: true, // Produtos são públicos
          is_active: true,
          display_order: uploadedImages.length,
        })
        .select()
        .single();

      if (dbError) {
        throw new Error(`Erro ao salvar no banco: ${dbError.message}`);
      }

      const uploadedImage: UploadedProductImage = {
        ...image,
        imageData: {
          id: imageData.id,
          webpUrl: imageData.webp_url,
          thumbnailUrls: imageData.thumbnail_urls,
          compressedSize: imageData.compressed_size,
          originalSize: imageData.original_size,
          compressionRatio: imageData.compression_ratio,
        }
      };
      
      uploadedImages.push(uploadedImage);
      console.log(`✅ Imagem ${image.file.name} enviada com sucesso`);
      
    } catch (error) {
      console.error(`❌ Erro ao processar imagem ${image.file.name}:`, error);
      console.error('📋 Detalhes do erro:', {
        fileName: image.file.name,
        fileSize: image.file.size,
        fileType: image.file.type,
        productId,
        sellerId,
        userId: user?.id,
        errorMessage: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      throw error;
    }
  }

  return uploadedImages;
}

// Função auxiliar para gerar nome seguro do arquivo
function generateSecureFileName(
  userId: string, 
  area: string, 
  imageType: string, 
  timestamp: number, 
  fileHash: string
): string {
  return `${userId}_${area}_${imageType}_${timestamp}_${fileHash}.webp`;
}

/**
 * Limpa URLs de objeto das imagens locais
 * @param images Array de imagens locais
 */
export function cleanupLocalImages(images: ProductImageFile[]): void {
  images.forEach(image => {
    URL.revokeObjectURL(image.preview);
  });
}
