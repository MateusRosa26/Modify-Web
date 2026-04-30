// =====================================================
// Lógica pura do flow de save de imagens do wizard.
// Decide quais imagens existentes manter/deletar com base
// no estado atual + URLs preservadas + sucesso do upload.
//
// SEGURANÇA: nunca retorna IDs para deletar se o upload falhou
// (parcial ou total). Isso evita perda de fotos quando uma falha
// transitória (rede, RLS, sessão expirada) interrompe o save.
// =====================================================

export interface ExistingImage {
  id: string;
  image: string;
}

export interface ImageInState {
  preview?: string;
  file?: unknown | null;
}

export interface ImageDeleteDecision {
  shouldDelete: boolean;
  idsToDelete: string[];
  reason: string;
}

export interface DecideOptions {
  existingImagesSnapshot: ExistingImage[];
  imagesInState: ImageInState[];
  isEditing: boolean;
  /** Resultado do upload: true = todos OK, false = algum falhou */
  uploadSucceeded: boolean;
  /** Quantas tentativas de upload houve. Se 0, upload não foi sequer iniciado. */
  uploadAttempted: number;
}

/**
 * Decide se devemos deletar imagens existentes do product_images.
 * Implementa a regra: NÃO deletar se upload falhou (parcial ou total).
 */
export function decideImageDeletes(opts: DecideOptions): ImageDeleteDecision {
  const { existingImagesSnapshot, imagesInState, isEditing, uploadSucceeded, uploadAttempted } = opts;

  if (!isEditing) {
    return { shouldDelete: false, idsToDelete: [], reason: 'criação — sem imagens antigas para limpar' };
  }

  if (existingImagesSnapshot.length === 0) {
    return { shouldDelete: false, idsToDelete: [], reason: 'nenhuma imagem existente no banco' };
  }

  // Bloqueia DELETE quando algum upload falhou (parcial ou total).
  // Se uploadAttempted=0, não há novas para subir e o DELETE pode rodar normalmente.
  if (uploadAttempted > 0 && !uploadSucceeded) {
    return {
      shouldDelete: false,
      idsToDelete: [],
      reason: 'upload falhou — preservando imagens originais',
    };
  }

  const preservedUrls = new Set(
    imagesInState
      .filter(img => typeof img.preview === 'string' && !img.preview.startsWith('blob:'))
      .map(img => img.preview as string),
  );

  const idsToDelete = existingImagesSnapshot
    .filter(img => !preservedUrls.has(img.image))
    .map(img => img.id);

  if (idsToDelete.length === 0) {
    return { shouldDelete: false, idsToDelete: [], reason: 'todas as URLs existentes ainda referenciadas' };
  }

  return {
    shouldDelete: true,
    idsToDelete,
    reason: `removendo ${idsToDelete.length} imagens não mais referenciadas`,
  };
}
