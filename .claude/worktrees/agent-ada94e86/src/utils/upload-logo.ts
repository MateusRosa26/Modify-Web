/**
 * Utilitário para fazer upload da logo para o Supabase Storage
 * 
 * USO:
 * 1. Salve a imagem da logo com o nome "modify-logo.png" (ou ajuste o nome abaixo)
 * 2. Execute este script ou chame a função uploadLogo() de um componente
 * 3. Certifique-se de que o bucket "logos" existe no Supabase Storage
 */

import { supabase } from '@lib/supabase';

/**
 * Faz upload da logo para o Supabase Storage
 * @param file Arquivo de imagem da logo (File object)
 * @returns URL pública da logo ou null em caso de erro
 */
export async function uploadLogo(file: File): Promise<string | null> {
  try {
    console.log('🚀 Iniciando upload da logo...');
    
    // Verificar se o usuário está autenticado
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    
    if (authError || !user) {
      console.error('❌ Erro: Usuário não autenticado. Para fazer upload, você precisa estar logado.');
      return null;
    }

    // Nome do arquivo no storage
    const fileName = 'modify-logo.png';
    const bucketName = 'logos';

    // Verificar se o bucket existe (opcional - pode dar erro se não existir)
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketExists = buckets?.some(bucket => bucket.name === bucketName);
    
    if (!bucketExists) {
      console.warn(`⚠️ Bucket "${bucketName}" não encontrado. Certifique-se de criar o bucket no Supabase Dashboard.`);
      console.log('📝 Para criar o bucket:');
      console.log('   1. Acesse o Supabase Dashboard');
      console.log('   2. Vá para Storage');
      console.log('   3. Crie um novo bucket chamado "logos"');
      console.log('   4. Configure como público (public)');
    }

    // Upload da imagem
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(fileName, file, {
        cacheControl: '3600',
        upsert: true, // Substituir se já existir
      });

    if (uploadError) {
      console.error('❌ Erro no upload:', uploadError);
      return null;
    }

    console.log('✅ Upload concluído:', uploadData.path);

    // Obter URL pública
    const { data: { publicUrl } } = supabase.storage
      .from(bucketName)
      .getPublicUrl(fileName);

    console.log('🔗 URL pública da logo:', publicUrl);
    console.log('✅ Logo disponível em:', publicUrl);

    return publicUrl;
  } catch (error: any) {
    console.error('❌ Erro inesperado:', error);
    return null;
  }
}

/**
 * Função auxiliar para converter uma URL de imagem para File object
 * Útil se você tem a imagem como URL ou base64
 */
export async function urlToFile(url: string, fileName: string): Promise<File | null> {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new File([blob], fileName, { type: blob.type });
  } catch (error) {
    console.error('Erro ao converter URL para File:', error);
    return null;
  }
}

