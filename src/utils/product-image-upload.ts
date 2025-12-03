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
      console.log('🗜️ Comprimindo imagem...', {
        name: image.file.name,
        size: image.file.size,
        type: image.file.type
      });
      
      let compressedImage;
      try {
        compressedImage = await compressImage(image.file, 'product_main' as ImageType);
        console.log('✅ Imagem comprimida:', {
          originalSize: image.file.size,
          compressedSize: compressedImage.size,
          format: compressedImage.format,
          uri: compressedImage.uri
        });
      } catch (compressionError) {
        console.error('❌ Erro na compressão:', compressionError);
        throw new Error(`Falha ao comprimir imagem ${image.file.name}: ${compressionError instanceof Error ? compressionError.message : String(compressionError)}`);
      }
      
      const originalSize = getFileSize(image.file);
      const compressedSize = compressedImage.size;

      // 4. Gerar thumbnails
      console.log('🖼️ Gerando thumbnails...');
      let thumbnails;
      try {
        thumbnails = await generateThumbnails(image.file, ['small', 'medium', 'micro']);
        console.log('✅ Thumbnails gerados:', Object.keys(thumbnails));
      } catch (thumbError) {
        console.error('❌ Erro ao gerar thumbnails:', thumbError);
        throw new Error(`Falha ao gerar thumbnails: ${thumbError instanceof Error ? thumbError.message : String(thumbError)}`);
      }

      // 5. Gerar nome e caminho do arquivo
      const fileName = generateSecureFileName(user.id, 'products', 'main', timestamp, fileHash);
      const storagePath = `seller/${sellerId}/products/${productId}`;
      const fullPath = `${storagePath}/${fileName}`;
      
      console.log('📝 Caminho do arquivo:', {
        fileName,
        fullPath,
        pathLength: fullPath.length
      });

      // 6. Converter URL de blob para Blob
      console.log('🔄 Convertendo blob...', { uri: compressedImage.uri });
      let compressedFile;
      try {
        const response = await fetch(compressedImage.uri);
        if (!response.ok) {
          throw new Error(`Fetch failed: ${response.status} ${response.statusText}`);
        }
        compressedFile = await response.blob();
        console.log('✅ Blob convertido:', {
          size: compressedFile.size,
          type: compressedFile.type
        });
      } catch (fetchError) {
        console.error('❌ Erro ao converter blob:', fetchError);
        throw new Error(`Falha ao converter blob: ${fetchError instanceof Error ? fetchError.message : String(fetchError)}`);
      }
      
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
      console.log('💾 Salvando no banco de dados...', {
        user_id: user.id,
        seller_id: sellerId,
        product_id: productId,
        image_type: 'main'
      });

      // Garantir que todos os valores numéricos sejam números, não strings
      const compressionRatio = parseFloat((compressedSize / originalSize).toFixed(2));
      
      const insertData = {
        user_id: user.id,
        seller_id: sellerId,
        user_type: 'seller',
        area: 'products',
        entity_id: productId,
        image_type: 'main',
        original_url: publicUrl,
        webp_url: publicUrl,
        thumbnail_urls: thumbnailUrls,
        file_hash: fileHash,
        security_hash: securityHash,
        original_size: parseInt(String(originalSize), 10),
        compressed_size: parseInt(String(compressedSize), 10),
        compression_ratio: compressionRatio,
        processing_time_ms: parseInt(String(compressedImage.processingTime), 10),
        width: parseInt(String(compressedImage.width), 10),
        height: parseInt(String(compressedImage.height), 10),
        format: String(compressedImage.format),
        quality: parseInt(String(compressedImage.quality), 10),
        is_public: true,
        is_active: true,
        display_order: uploadedImages.length,
      };

      console.log('📝 Dados a serem inseridos:', insertData);

      const { data: imageData, error: dbError } = await supabase
        .from('image_uploads')
        .insert(insertData)
        .select()
        .single();

      if (dbError) {
        console.error('❌ Erro ao salvar no banco:', {
          message: dbError.message,
          code: dbError.code,
          details: dbError.details,
          hint: dbError.hint,
          insertData
        });
        throw new Error(`Erro ao salvar no banco: ${dbError.message} (code: ${dbError.code})`);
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
