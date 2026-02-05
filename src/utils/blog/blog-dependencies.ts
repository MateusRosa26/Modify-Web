/**
 * Gerenciador de dependências do blog
 * Carrega dependências dinamicamente apenas quando necessário
 * 
 * IMPORTANTE: Este arquivo usa imports dinâmicos para evitar erros
 * quando as dependências não estão instaladas
 */

let matterModule: any = null;
let markedModule: any = null;
let dompurifyModule: any = null;

/**
 * Carrega gray-matter dinamicamente
 * Usa eval para evitar análise estática pelo Vite durante o build
 */
export async function loadGrayMatter() {
  if (matterModule) return matterModule;
  
  try {
    // Usar eval para evitar análise estática do Vite
    // eslint-disable-next-line no-eval
    matterModule = await eval('import("gray-matter")');
    return matterModule.default || matterModule;
  } catch (error: any) {
    const errorMsg = error?.message || String(error);
    if (errorMsg.includes('gray-matter') || errorMsg.includes('Cannot find module') || errorMsg.includes('Failed to fetch')) {
      throw new Error(
        'gray-matter não está instalado. Execute: npm install gray-matter'
      );
    }
    throw error;
  }
}

/**
 * Carrega marked dinamicamente
 */
export async function loadMarked() {
  if (markedModule) return markedModule;
  
  try {
    // eslint-disable-next-line no-eval
    markedModule = await eval('import("marked")');
    const marked = markedModule.marked || markedModule.default || markedModule;
    
    // Configurar marked
    if (marked.setOptions) {
      marked.setOptions({
        breaks: true,
        gfm: true,
        headerIds: true,
        mangle: false,
      });
    }
    
    return marked;
  } catch (error: any) {
    const errorMsg = error?.message || String(error);
    if (errorMsg.includes('marked') || errorMsg.includes('Cannot find module') || errorMsg.includes('Failed to fetch')) {
      throw new Error(
        'marked não está instalado. Execute: npm install marked'
      );
    }
    throw error;
  }
}

/**
 * Carrega DOMPurify dinamicamente
 */
export async function loadDOMPurify() {
  if (dompurifyModule) return dompurifyModule;
  
  try {
    // eslint-disable-next-line no-eval
    dompurifyModule = await eval('import("dompurify")');
    return dompurifyModule.default || dompurifyModule;
  } catch (error: any) {
    const errorMsg = error?.message || String(error);
    if (errorMsg.includes('dompurify') || errorMsg.includes('Cannot find module') || errorMsg.includes('Failed to fetch')) {
      throw new Error(
        'dompurify não está instalado. Execute: npm install dompurify'
      );
    }
    throw error;
  }
}
