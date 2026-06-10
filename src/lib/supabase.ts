// Cliente Supabase para React Web
// Documentação: https://supabase.com/docs/guides/auth/web

import { createClient } from "@supabase/supabase-js";

// Usar variáveis de ambiente
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'placeholder-key';

if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY) {
  console.warn('⚠️ Variáveis de ambiente do Supabase não encontradas. A aplicação pode não funcionar corretamente. Verifique se VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY estão definidas no arquivo .env');
}

// Configurações de timeout e retry
const REQUEST_TIMEOUT = 30000; // 30 segundos
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // 1 segundo

// Função para criar fetch com timeout e retry
export const createFetchWithRetry = () => {
  return async (url: RequestInfo | URL, options?: RequestInit): Promise<Response> => {
    let lastError: Error | null = null;
    
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        // Criar AbortController para timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
        
        try {
          // Garantir que os headers corretos sejam enviados para o Supabase
          const headers = new Headers(options?.headers);
          if (!headers.has('Accept')) {
            headers.set('Accept', 'application/json');
          }
          // Não forçar Content-Type quando o body é FormData ou Blob/File — o browser
          // precisa definir multipart/form-data com boundary (ou o mime do Blob) sozinho.
          // Forçar application/json aqui quebra uploads do Storage com mime type errado.
          const body = options?.body;
          const isBinaryBody =
            (typeof FormData !== 'undefined' && body instanceof FormData) ||
            (typeof Blob !== 'undefined' && body instanceof Blob);
          if (
            !headers.has('Content-Type') &&
            !isBinaryBody &&
            options?.method &&
            ['POST', 'PUT', 'PATCH'].includes(options.method)
          ) {
            headers.set('Content-Type', 'application/json');
          }
          
          const response = await fetch(url, {
            ...options,
            headers,
            signal: controller.signal,
          });
          
          clearTimeout(timeoutId);
          
          // Se a resposta foi bem-sucedida ou erro não é de conexão, retornar
          if (response.ok || (response.status >= 400 && response.status < 500)) {
            return response;
          }
          
          // Para erros 5xx, tentar novamente
          if (response.status >= 500 && attempt < MAX_RETRIES - 1) {
            lastError = new Error(`Server error: ${response.status}`);
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (attempt + 1)));
            continue;
          }
          
          return response;
        } catch (fetchError: any) {
          clearTimeout(timeoutId);
          
          // Se foi abortado por timeout
          if (fetchError.name === 'AbortError') {
            lastError = new Error('Request timeout');
            if (attempt < MAX_RETRIES - 1) {
              await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (attempt + 1)));
              continue;
            }
            throw lastError;
          }
          
          // Verificar se é erro de conexão
          if (
            fetchError.message?.includes('Failed to fetch') ||
            fetchError.message?.includes('NetworkError') ||
            fetchError.message?.includes('network') ||
            !navigator.onLine
          ) {
            lastError = new Error('Connection failed. If the problem persists, please check your internet connection or VPN');
            
            // Se não estiver online, não tentar novamente
            if (!navigator.onLine) {
              throw lastError;
            }
            
            // Tentar novamente se ainda houver tentativas
            if (attempt < MAX_RETRIES - 1) {
              await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (attempt + 1)));
              continue;
            }
          }
          
          throw fetchError;
        }
      } catch (error: any) {
        lastError = error;
        
        // Se não for erro de conexão ou já tentamos todas as vezes, lançar erro
        if (
          !error.message?.includes('Connection failed') &&
          !error.message?.includes('timeout') &&
          attempt >= MAX_RETRIES - 1
        ) {
          throw error;
        }
        
        // Se ainda houver tentativas e for erro de conexão, continuar
        if (attempt < MAX_RETRIES - 1) {
          await new Promise(resolve => setTimeout(resolve, RETRY_DELAY * (attempt + 1)));
          continue;
        }
      }
    }
    
    // Se chegou aqui, todas as tentativas falharam
    throw lastError || new Error('Connection failed after multiple attempts');
  };
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true, // Para React web, detectar sessão na URL
    flowType: 'pkce', // Usar PKCE para segurança adicional
  },
  global: {
    fetch: createFetchWithRetry(),
    headers: {
      'x-client-info': 'modify-web@1.0.0',
    },
  },
});

// Para testar a conexão com Supabase, use este código em um componente:
// const testSupabaseConnection = async () => {
//   try {
//     const { data, error } = await supabase.from("users").select("*").limit(1);
//     if (error) {
//       console.log("Erro ao buscar usuários:", error.message);
//     } else {
//       console.log("Usuários encontrados:", data);
//     }
//   } catch (err) {
//     console.log("Erro inesperado ao testar Supabase:", err);
//   }
// };
