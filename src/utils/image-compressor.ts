// =====================================================
// UTILITÁRIO: Compressão de Imagens de Produtos
// =====================================================
// Comprime imagens mantendo alta qualidade visual
// Otimizado para fotos de produtos de moda

import imageCompression from 'browser-image-compression';

export interface CompressionOptions {
  maxSizeMB?: number;        // Tamanho máximo em MB (padrão: 2MB)
  maxWidthOrHeight?: number; // Dimensão máxima (padrão: 2048px)
  useWebWorker?: boolean;    // Usar web worker (padrão: true)
  quality?: number;          // Qualidade 0-1 (padrão: 0.85)
}

export interface CompressionResult {
  compressedFile: File;
  originalSize: number;
  compressedSize: number;
  compressionRatio: number; // Porcentagem de redução
  width: number;
  height: number;
}

/**
 * Comprime uma imagem mantendo alta qualidade
 * Otimizado para fotos de produtos
 */
export async function compressProductImage(
  file: File,
  options: CompressionOptions = {}
): Promise<CompressionResult> {
  const startTime = Date.now();
  
  // Configurações padrão otimizadas para produtos
  const defaultOptions = {
    maxSizeMB: 2,              // Máximo 2MB após compressão
    maxWidthOrHeight: 2048,    // Máximo 2048px (ótimo para produtos)
    useWebWorker: true,        // Processar em background
    quality: 0.85,             // 85% de qualidade (quase imperceptível)
    fileType: 'image/webp',                 // Sempre converter para WebP para melhor compressão
    preserveExif: false,       // Remover metadados para reduzir tamanho
  };

  const compressionOptions = { ...defaultOptions, ...options };

  console.log('🖼️ Iniciando compressão:', {
    arquivo: file.name,
    tamanhoOriginal: `${(file.size / 1024 / 1024).toFixed(2)}MB`,
    opcoes: compressionOptions
  });

  try {
    // Validar que é uma imagem
    if (!file.type.startsWith('image/')) {
      throw new Error(`Arquivo não é uma imagem. Tipo: ${file.type}`);
    }
    
    // Comprimir imagem
    const compressedBlob = await imageCompression(file, compressionOptions);
    
    // CRÍTICO: Garantir que o File resultante tenha o tipo MIME correto
    // A biblioteca pode retornar um File sem tipo ou com tipo errado
    const correctMimeType = file.type || 'image/jpeg';
    const compressedFile = new File([compressedBlob], file.name, {
      type: correctMimeType,
      lastModified: Date.now(),
    });
    
    console.log('🔍 Verificação do tipo MIME:', {
      original: file.type,
      aposCompressao: compressedBlob.type,
      corrigido: compressedFile.type
    });

    // Obter dimensões da imagem comprimida
    const { width, height } = await getDimensions(compressedFile);

    const originalSize = file.size;
    const compressedSize = compressedFile.size;
    const compressionRatio = ((originalSize - compressedSize) / originalSize) * 100;

    const processingTime = Date.now() - startTime;

    console.log('✅ Compressão concluída:', {
      tamanhoOriginal: `${(originalSize / 1024 / 1024).toFixed(2)}MB`,
      tamanhoComprimido: `${(compressedSize / 1024 / 1024).toFixed(2)}MB`,
      reducao: `${compressionRatio.toFixed(1)}%`,
      dimensoes: `${width}x${height}px`,
      tempo: `${processingTime}ms`
    });

    return {
      compressedFile,
      originalSize,
      compressedSize,
      compressionRatio,
      width,
      height
    };
  } catch (error) {
    console.error('❌ Erro na compressão:', error);
    throw new Error(`Falha ao comprimir imagem: ${error instanceof Error ? error.message : 'Erro desconhecido'}`);
  }
}

/**
 * Obter dimensões de uma imagem
 */
function getDimensions(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve({
        width: img.width,
        height: img.height
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar imagem'));
    };

    img.src = url;
  });
}

/**
 * Verifica se um arquivo precisa ser comprimido
 */
export function needsCompression(file: File, maxSizeMB: number = 2): boolean {
  const fileSizeMB = file.size / 1024 / 1024;
  return fileSizeMB > maxSizeMB;
}

/**
 * Formatar tamanho de arquivo para exibição
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

