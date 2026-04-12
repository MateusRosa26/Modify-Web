/**
 * TESTE DE UPLOAD DIRETO COM FETCH
 * Bypassa o SDK do Supabase para testar se o problema está no SDK
 */

import { supabase } from '@lib/supabase';

export async function testeUploadFetchDireto() {
  console.log('🔬 ========================================');
  console.log('🔬 TESTE DE UPLOAD DIRETO COM FETCH');
  console.log('🔬 Bypassing Supabase SDK');
  console.log('🔬 ========================================');

  try {
    // 1. Pegar token de autenticação
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session) {
      console.error('❌ Sem autenticação');
      return { error: 'Not authenticated' };
    }

    const token = session.access_token;
    console.log('1️⃣ Token obtido:', token.substring(0, 20) + '...');

    // 2. Criar PNG minimalista
    const pngData = atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
    const pngArray = new Uint8Array(pngData.length);
    for (let i = 0; i < pngData.length; i++) {
      pngArray[i] = pngData.charCodeAt(i);
    }
    const pngBlob = new Blob([pngArray], { type: 'image/png' });
    
    console.log('2️⃣ PNG criado:', {
      size: pngBlob.size,
      type: pngBlob.type
    });

    // 3. Pegar URL do projeto
    const projectUrl = import.meta.env.VITE_SUPABASE_URL;
    const bucketName = 'product-images';
    const fileName = `test-fetch-direto-${Date.now()}.png`;
    
    const uploadUrl = `${projectUrl}/storage/v1/object/${bucketName}/${fileName}`;
    
    console.log('3️⃣ URL de upload:', uploadUrl);

    // 4. Fazer upload com FETCH DIRETO
    console.log('4️⃣ Iniciando upload com fetch...');
    
    const response = await fetch(uploadUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'image/png', // ✅ Explícito
        'x-upsert': 'true'
      },
      body: pngBlob
    });

    console.log('5️⃣ Response Status:', response.status, response.statusText);
    console.log('5️⃣ Response Headers:', Object.fromEntries(response.headers.entries()));

    const responseText = await response.text();
    console.log('5️⃣ Response Body:', responseText);

    if (response.ok) {
      console.log('✅ ✅ ✅ UPLOAD COM FETCH FUNCIONOU! ✅ ✅ ✅');
      console.log('🎯 CONCLUSÃO: O problema é o SDK do Supabase!');
      return {
        success: true,
        method: 'fetch',
        fileName,
        conclusion: 'SDK do Supabase está com bug'
      };
    } else {
      console.log('❌ Upload com fetch também falhou');
      console.log('🎯 CONCLUSÃO: O problema pode ser no bucket ou permissões');
      return {
        success: false,
        method: 'fetch',
        status: response.status,
        error: responseText,
        conclusion: 'Problema no bucket ou configuração do Supabase'
      };
    }

  } catch (error: any) {
    console.error('❌ Erro no teste:', error);
    return {
      success: false,
      error: error.message
    };
  } finally {
    console.log('🔬 ========================================');
  }
}

