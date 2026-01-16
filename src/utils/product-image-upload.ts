// Upload de imagens de produto - SIMPLES e DIRETO
// Sem compressão, sem thumbnails - apenas upload da imagem original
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
 * Upload DIRETO - sem compressão, sem thumbnails
 * Apenas sobe a imagem original para o Supabase Storage
 */
export async function uploadProductImages(
  images: ProductImageFile[],
  productId: string,
  sellerId: string
): Promise<UploadedProductImage[]> {
  console.log('');
  console.log('🚀'.repeat(30));
  console.log('🚀 INICIANDO UPLOAD DE IMAGENS');
  console.log('🚀'.repeat(30));
  console.log(`📊 Total de imagens a fazer upload: ${images.length}`);
  console.log(`🆔 Product ID: ${productId}`);
  console.log(`👤 Seller ID: ${sellerId}`);
  
  // Calcular tamanho total (apenas informativo)
  const totalSize = images.reduce((sum, img) => sum + img.file.size, 0);
  const totalSizeMB = (totalSize / 1024 / 1024).toFixed(2);
  
  console.log(`📦 Tamanho total: ${totalSizeMB}MB (${images.length} arquivos)`);
  console.log('💡 Lembre-se: Limite de 50MB é POR ARQUIVO, não total');
  console.log('');
  
  console.log('📋 RESUMO DAS IMAGENS:');
  images.forEach((img, idx) => {
    console.log(`  ${idx + 1}. ${img.file.name}`);
    console.log(`     - Principal? ${img.isMain ? '⭐ SIM' : 'NÃO'}`);
    console.log(`     - Tipo: ${img.file.type}`);
    console.log(`     - Tamanho: ${(img.file.size / 1024 / 1024).toFixed(2)}MB`);
    console.log(`     - ID: ${img.id}`);
  });
  console.log('');
  
  const uploadedImages: UploadedProductImage[] = [];
  const errors: { fileName: string; error: any }[] = [];
  
  // Buscar usuário autenticado
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    throw new Error('Usuário não autenticado');
  }

  // ✅ CORREÇÃO: Garantir que apenas UMA imagem seja marcada como principal
  // Se múltiplas imagens estão marcadas como principais, manter apenas a primeira
  const mainImagesCount = images.filter(img => img.isMain).length;
  if (mainImagesCount > 1) {
    console.warn(`⚠️ Múltiplas imagens marcadas como principais (${mainImagesCount}). Apenas a primeira será mantida como principal.`);
    let firstMainFound = false;
    images.forEach(img => {
      if (img.isMain && !firstMainFound) {
        firstMainFound = true;
      } else if (img.isMain && firstMainFound) {
        img.isMain = false;
      }
    });
  } else if (mainImagesCount === 0 && images.length > 0) {
    // Se nenhuma imagem está marcada como principal, marcar a primeira
    console.warn('⚠️ Nenhuma imagem marcada como principal. Marcando a primeira como principal.');
    images[0].isMain = true;
  }

  // ✅ CORREÇÃO: Antes de inserir novas imagens, desmarcar todas as imagens principais existentes
  // Isso garante que apenas a nova imagem principal seja marcada
  const mainImage = images.find(img => img.isMain);
  if (mainImage) {
    console.log('🔧 Desmarcando imagens principais existentes...');
    await supabase
      .from('product_images')
      .update({ is_primary: false })
      .eq('product_id', productId)
      .eq('is_primary', true);
  }

  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    
    try {
      console.log('');
      console.log('═'.repeat(60));
      console.log(`📤 UPLOAD ${i + 1}/${images.length}: ${image.file.name}`);
      console.log(`   📋 Tipo original: ${image.file.type}`);
      console.log(`   📏 Tamanho: ${(image.file.size / 1024 / 1024).toFixed(2)}MB`);
      console.log(`   🎯 É principal? ${image.isMain ? 'SIM' : 'NÃO'}`);
      
      // Validar tipo MIME
      if (!image.file.type || !image.file.type.startsWith('image/')) {
        console.error(`❌ Tipo MIME inválido: "${image.file.type || 'undefined'}"`);
        console.error(`❌ Arquivo completo:`, {
          name: image.file.name,
          type: image.file.type,
          size: image.file.size,
          lastModified: image.file.lastModified
        });
        throw new Error(
          `Arquivo ${image.file.name} tem tipo MIME inválido: "${image.file.type || 'vazio'}". ` +
          `Tipos aceitos: image/jpeg, image/png, image/webp, image/gif`
        );
      }
      
      // 1. Gerar nome único
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(7);
      const ext = image.file.name.split('.').pop() || 'jpg';
      const fileName = `${timestamp}_${randomStr}.${ext}`;
      
      // 2. Caminho no storage
      const storagePath = `seller/${sellerId}/products/${productId}/${fileName}`;
      
      console.log('📁 Caminho:', storagePath);
      
      // Validar tamanho do arquivo (máximo 50MB conforme bucket)
      const maxSize = 50 * 1024 * 1024; // 50MB
      if (image.file.size > maxSize) {
        throw new Error(`Imagem ${image.file.name} é muito grande (${(image.file.size / 1024 / 1024).toFixed(2)}MB). Máximo permitido: 50MB`);
      }
      
      console.log(`📏 Tamanho do arquivo: ${(image.file.size / 1024 / 1024).toFixed(2)}MB`);
      
      // DIAGNÓSTICO: Log completo do objeto File
      console.log('🔬 DIAGNÓSTICO COMPLETO DO FILE:', {
        name: image.file.name,
        type: image.file.type,
        size: image.file.size,
        lastModified: image.file.lastModified,
        constructor: image.file.constructor.name,
        isFile: image.file instanceof File,
        isBlob: image.file instanceof Blob
      });
      
      // SOLUÇÃO DEFINITIVA: Converter para Blob com tipo correto
      // O problema pode ser que o File object não está sendo serializado corretamente
      let contentType = image.file.type;
      
      // Se tipo vazio, detectar pela extensão
      if (!contentType || !contentType.startsWith('image/')) {
        const extension = fileName.split('.').pop()?.toLowerCase();
        contentType = extension === 'png' ? 'image/png' :
                     extension === 'jpg' || extension === 'jpeg' ? 'image/jpeg' :
                     extension === 'webp' ? 'image/webp' :
                     extension === 'gif' ? 'image/gif' : 'image/jpeg';
        console.log(`⚠️ Tipo detectado pela extensão (${extension}): ${contentType}`);
      }
      
      console.log('📤 Preparando upload com Content-Type:', contentType);
      
      // Converter File para Blob explicitamente com o tipo correto
      const blob = new Blob([image.file], { type: contentType });
      
      console.log('🔬 BLOB CRIADO:', {
        size: blob.size,
        type: blob.type,
        isBlob: blob instanceof Blob
      });
      
      // ✅ SOLUÇÃO DEFINITIVA: Usar FETCH DIRETO em vez do SDK
      // O SDK do Supabase tem bug e envia Content-Type errado
      console.log('🚀 Upload com FETCH direto (bypass SDK)...');
      
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Sessão não encontrada');
      }
      
      const projectUrl = import.meta.env.VITE_SUPABASE_URL;
      const uploadUrl = `${projectUrl}/storage/v1/object/product-images/${storagePath}`;
      
      console.log('📍 URL:', uploadUrl);
      console.log('🔐 Token:', session.access_token.substring(0, 20) + '...');
      
      const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': contentType,
          'x-upsert': 'true'
        },
        body: blob
      });
      
      console.log('📡 Response:', response.status, response.statusText);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ Erro no upload:', errorText);
        throw new Error(
          `Erro no upload de ${image.file.name}: ${response.status} - ${errorText}`
        );
      }
      
      const uploadData = await response.json();
      console.log('✅ Upload OK:', uploadData.Key || storagePath);

      // 4. Obter URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('product-images')
        .getPublicUrl(storagePath);

      console.log('🔗 URL pública:', publicUrl);

      // 5. Salvar referência no banco
      const imageRecord = {
        product_id: productId,
        image: publicUrl,
        image_type: image.isMain ? 'MAIN' : 'GALLERY', // ✅ Corrigido: GALLERY em vez de SECONDARY
        is_primary: image.isMain,
        order: i,
      };
      
      console.log(`💾 Salvando no banco (imagem ${i + 1}):`, imageRecord);
      
      const { data: insertedData, error: dbError } = await supabase
        .from('product_images')
        .insert(imageRecord)
        .select();

      if (dbError) {
        console.error('❌ Erro ao salvar no banco:', dbError);
        console.error('❌ Detalhes do erro:', {
          message: dbError.message,
          code: dbError.code,
          details: dbError.details,
          hint: dbError.hint
        });
        // Continuar mesmo se falhar o banco - a imagem já está no storage
      } else {
        console.log('✅ Salvo no banco!', insertedData);
      }

      uploadedImages.push({
        ...image,
        uploadedUrl: publicUrl
      });

      console.log(`✅ ✅ ✅ Imagem ${i + 1}/${images.length} concluída!`);
      console.log('═'.repeat(60));
      
    } catch (error: any) {
      console.error('');
      console.error('❌'.repeat(20));
      console.error(`❌ ERRO na imagem ${i + 1}/${images.length}: ${image.file.name}`);
      console.error(`❌ Motivo:`, error.message || error);
      console.error(`❌ Stack:`, error.stack);
      console.error('❌'.repeat(20));
      console.error('');
      
      errors.push({
        fileName: image.file.name,
        error: error.message || error
      });
      
      // ⚠️ NÃO jogar erro - continuar com as outras imagens
      // Se quiser que TODAS as imagens sejam obrigatórias, descomente a linha abaixo:
      // throw error;
      
      console.log('⚠️ Continuando com as próximas imagens...');
    }
  }

  console.log('');
  console.log('🎉'.repeat(30));
  console.log(`🎉 UPLOAD COMPLETO! ${uploadedImages.length}/${images.length} imagens enviadas`);
  
  if (errors.length > 0) {
    console.log('');
    console.log('⚠️ ERROS ENCONTRADOS:');
    errors.forEach((err, idx) => {
      console.log(`  ${idx + 1}. ${err.fileName}: ${err.error}`);
    });
  }
  
  console.log('');
  console.log('📊 RESULTADO FINAL:');
  console.log(`   ✅ Sucesso: ${uploadedImages.length}`);
  console.log(`   ❌ Falhas: ${errors.length}`);
  console.log(`   📁 Total processado: ${images.length}`);
  console.log('🎉'.repeat(30));
  
  if (uploadedImages.length === 0) {
    throw new Error('Nenhuma imagem foi enviada com sucesso');
  }
  
  return uploadedImages;
}

/**
 * Limpar URLs de blob criadas localmente
 */
export function cleanupLocalImages(images: ProductImageFile[]): void {
  images.forEach(image => {
    if (image.preview && image.preview.startsWith('blob:')) {
      URL.revokeObjectURL(image.preview);
    }
  });
}


