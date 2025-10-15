// Cliente Supabase para React Web
// Documentação: https://supabase.com/docs/guides/auth/web

import { createClient } from "@supabase/supabase-js";

// Usar variáveis de ambiente
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Variáveis de ambiente do Supabase não encontradas. Verifique se VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY estão definidas no .env');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true, // Para React web, detectar sessão na URL
    flowType: 'pkce' // Usar PKCE para segurança adicional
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
