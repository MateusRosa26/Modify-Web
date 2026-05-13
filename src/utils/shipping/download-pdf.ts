/**
 * Força o download de um PDF mesmo quando a URL é cross-origin (ex.: Supabase Storage).
 * O atributo `download` em <a> é silenciosamente ignorado pelos navegadores para URLs
 * cross-origin, o que faz o PDF abrir em nova aba em vez de ser baixado. Esta função
 * faz fetch → blob → cria URL same-origin para garantir o download direto.
 */
export const forceDownloadPdf = async (url: string, filename: string): Promise<void> => {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch (error) {
    console.error('[forceDownloadPdf] Falha ao baixar PDF, abrindo em nova aba como fallback:', error);
    window.open(url, '_blank', 'noopener,noreferrer');
  }
};
