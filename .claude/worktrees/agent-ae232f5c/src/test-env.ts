// Teste de carregamento de variáveis de ambiente
console.log('=== TESTE DE VARIÁVEIS DE AMBIENTE ===');
console.log('VITE_SUPABASE_URL:', import.meta.env.VITE_SUPABASE_URL);
console.log('VITE_SUPABASE_ANON_KEY:', import.meta.env.VITE_SUPABASE_ANON_KEY);
console.log('Todas as variáveis:', import.meta.env);
console.log('Tipo de import.meta.env:', typeof import.meta.env);
console.log('Keys de import.meta.env:', Object.keys(import.meta.env));
console.log('=== FIM DO TESTE ===');
