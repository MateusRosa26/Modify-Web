// =====================================================
// TESTE DIAGNÓSTICO: Upload de Imagem
// Teste minimalista para identificar problema exato
// =====================================================

import { supabase } from '@lib/supabase';

export async function testeUploadDiagnostico() {
  console.log('🔬 ========================================');
  console.log('🔬 INICIANDO TESTE DIAGNÓSTICO DE UPLOAD');
  console.log('🔬 ========================================');

  // 1. Verificar autenticação
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  console.log('1️⃣ Autenticação:', user ? '✅ OK' : '❌ ERRO', authError);

  if (!user) {
    console.error('❌ Usuário não autenticado!');
    return;
  }

  // 2. Buscar seller_id
  const { data: sellerProfile } = await supabase
    .from('seller_profiles')
    .select('id')
    .eq('user_id', user.id)
    .single();

  console.log('2️⃣ Seller ID:', sellerProfile?.id || 'NÃO ENCONTRADO');

  // 3. Criar um File de teste SIMPLES
  const testText = 'TESTE DE IMAGEM';
  const testBlob = new Blob([testText], { type: 'text/plain' });
  console.log('3️⃣ Blob de teste criado:', {
    size: testBlob.size,
    type: testBlob.type
  });

  // 4. Testar upload com TEXT primeiro
  const testPathText = `seller/${sellerProfile?.id}/test/teste-texto-${Date.now()}.txt`;
  console.log('4️⃣ Testando upload de TEXTO:', testPathText);

  const { data: textData, error: textError } = await supabase.storage
    .from('product-images')
    .upload(testPathText, testBlob, {
      contentType: 'text/plain',
      upsert: true
    });

  console.log('4️⃣ Resultado texto:', textData ? '✅ OK' : '❌ ERRO', textError);

  // 5. Criar uma imagem REAL mínima (1x1 PNG)
  // PNG de 1x1 pixel transparente em base64
  const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const pngBinary = atob(pngBase64);
  const pngArray = new Uint8Array(pngBinary.length);
  for (let i = 0; i < pngBinary.length; i++) {
    pngArray[i] = pngBinary.charCodeAt(i);
  }
  const pngBlob = new Blob([pngArray], { type: 'image/png' });
  
  console.log('5️⃣ PNG de teste criado:', {
    size: pngBlob.size,
    type: pngBlob.type
  });

  // 6. Testar upload de PNG
  const testPathPng = `seller/${sellerProfile?.id}/test/teste-imagem-${Date.now()}.png`;
  console.log('6️⃣ Testando upload de PNG:', testPathPng);

  const { data: pngData, error: pngError } = await supabase.storage
    .from('product-images')
    .upload(testPathPng, pngBlob, {
      contentType: 'image/png',
      upsert: true
    });

  console.log('6️⃣ Resultado PNG:', pngData ? '✅ OK' : '❌ ERRO', pngError);

  // 7. Teste com FormData (alternativa)
  console.log('7️⃣ Testando com FormData...');
  const formData = new FormData();
  const pngFile = new File([pngArray], 'teste.png', { type: 'image/png' });
  formData.append('file', pngFile);

  console.log('7️⃣ File criado:', {
    name: pngFile.name,
    type: pngFile.type,
    size: pngFile.size
  });

  const testPathFile = `seller/${sellerProfile?.id}/test/teste-file-${Date.now()}.png`;
  
  const { data: fileData, error: fileError } = await supabase.storage
    .from('product-images')
    .upload(testPathFile, pngFile, {
      contentType: 'image/png',
      upsert: true
    });

  console.log('7️⃣ Resultado File:', fileData ? '✅ OK' : '❌ ERRO', fileError);

  // 8. Verificar versão do SDK
  console.log('8️⃣ Informações do ambiente:', {
    userAgent: navigator.userAgent,
    url: window.location.href,
    protocol: window.location.protocol,
    isLocalhost: window.location.hostname === 'localhost'
  });

  console.log('🔬 ========================================');
  console.log('🔬 TESTE DIAGNÓSTICO COMPLETO');
  console.log('🔬 ========================================');

  return {
    auth: !!user,
    sellerId: sellerProfile?.id,
    textUpload: !textError,
    pngUpload: !pngError,
    fileUpload: !fileError
  };
}

