// Upload SIMPLIFICADO de imagens de produto
import { supabase } from '../lib/supabase';

export interface ProductImageFile {
  id: string;
  file: File;
  preview: string;
  isMain: boolean;
  colorId?: string;
  colorName?: string;
}

export interface UploadedProductImage extends ProductImageFile {
  uploadedUrl?: string;
}

/**
 * Upload SIMPLES e DIRETO - sem compressão, sem thumbnails
 */
export async function uploadProductImages(
  images: ProductImageFile[],
  productId: string,
  sellerId: string
): Promise<UploadedProductImage[]> {
  console.log('🚀 Iniciando upload SIMPLIFICADO de imagens...');
  
  const uploadedImages: UploadedProductImage[] = [];
  
  // Buscar usuário autenticado
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('Usuário não autenticado');
  }

  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    
    try {
      console.log(`📤 Upload ${i + 1}/${images.length}: ${image.file.name}`);
      
      // 1. Gerar nome único e simples
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(7);
      const ext = image.file.name.split('.').pop() || 'jpg';
      const fileName = `${timestamp}_${randomStr}.${ext}`;
      
      // 2. Caminho no storage
      const storagePath = `seller/${sellerId}/products/${productId}/${fileName}`;
      
      console.log('📁 Caminho:', storagePath);
      
      // 3. Upload DIRETO para o Storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('product-images')
        .upload(storagePath, image.file, {
          cacheControl: '3600',
          upsert: false,
        });

      if (uploadError) {
        console.error('❌ Erro no upload:', uploadError);
        throw new Error(`Erro no upload: ${uploadError.message}`);
      }

      console.log('✅ Upload OK:', uploadData.path);

      // 4. Obter URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('product-images')
        .getPublicUrl(storagePath);

      console.log('🔗 URL pública:', publicUrl);

      // 5. Salvar referência no banco (SIMPLIFICADO)
      const { error: dbError } = await supabase
        .from('product_images')
        .insert({
          product_id: productId,
          image: publicUrl,
          image_type: image.isMain ? 'MAIN' : 'SECONDARY',
          is_primary: image.isMain,
          order: i,
        });

      if (dbError) {
        console.error('❌ Erro ao salvar no banco:', dbError);
        // Continuar mesmo se falhar o banco - a imagem já está no storage
      }

      uploadedImages.push({
        ...image,
        uploadedUrl: publicUrl
      });

      console.log(`✅ Imagem ${i + 1} concluída!`);
      
    } catch (error) {
      console.error(`❌ Erro na imagem ${image.file.name}:`, error);
      throw error;
    }
  }

  console.log(`🎉 Upload completo! ${uploadedImages.length} imagens enviadas`);
  return uploadedImages;
}

/**
 * Limpar URLs de blob
 */
export function cleanupLocalImages(images: ProductImageFile[]): void {
  images.forEach(image => {
    if (image.preview && image.preview.startsWith('blob:')) {
      URL.revokeObjectURL(image.preview);
    }
  });
}

