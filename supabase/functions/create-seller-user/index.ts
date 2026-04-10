commit 437431ccb39cc342997fbc89b879c66ec87aa0b8
Author: Mateus <mateus9898@gmail.com>
Date:   Fri Apr 10 13:53:21 2026 -0300

    fix(auth): enhance orphan user cleanup in seller account creation
    
    - Implemented preemptive cleanup for orphan users existing only in auth.users without corresponding entries in public.users.
    - Improved error handling during user listing to ensure better feedback on potential issues.
    - Streamlined the process of identifying and deleting orphan users to facilitate smoother account creation.
    
    These changes enhance the reliability of the seller account creation process by ensuring that orphaned users do not interfere with new user registrations.

diff --git a/supabase/functions/create-seller-user/index.ts b/supabase/functions/create-seller-user/index.ts
index de4a00da..bad6115e 100644
--- a/supabase/functions/create-seller-user/index.ts
+++ b/supabase/functions/create-seller-user/index.ts
@@ -329,10 +329,26 @@ serve(async (req) => {
       const { error: authErr } = await supabase.auth.admin.deleteUser(existingUser.id)
       if (authErr) console.warn('[create-seller-user] Cleanup auth.users:', authErr.message)
     }
-    // Nota: órfãos que existem apenas em auth.users (sem public.users) serão
-    // detectados quando admin.createUser() retornar erro de duplicata.
-    // Nesse caso, tentamos deletar e recriar. Evita listUsers() que carrega
-    // todos os usuários na memória.
+    // Limpeza pré-emptiva: órfãos que existem APENAS em auth.users (sem public.users).
+    try {
+      const { data: listData, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
+      if (!listError && listData?.users) {
+        const authOrphan = listData.users.find((u: any) => u.email === email)
+        if (authOrphan) {
+          // Existe em auth.users — verificar se tem entrada em public.users
+          const { data: publicEntry } = await supabase.from('users').select('id').eq('id', authOrphan.id).maybeSingle()
+          if (!publicEntry) {
+            // Órfão auth-only: deletar para permitir recriação
+            console.log('[create-seller-user] Limpando órfão auth-only:', authOrphan.id)
+            await supabase.auth.admin.deleteUser(authOrphan.id)
+          }
+        }
+      } else if (listError) {
+        console.warn('[create-seller-user] Erro ao listar auth users:', listError.message)
+      }
+    } catch (preCheckErr) {
+      console.warn('[create-seller-user] Erro no pre-check auth orphan:', preCheckErr)
+    }
 
     // --- Checar CPF/CNPJ duplicados em seller_profiles ---
     // Se o dono do CPF/CNPJ for um usuário não-verificado (órfão), limpa e prossegue.
@@ -423,7 +439,8 @@ serve(async (req) => {
         // Buscar por email via listUsers e deletar para permitir recriação.
         console.log('[create-seller-user] Órfão auth-only detectado, buscando por email para limpar...')
         try {
-          const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 50 })
+          const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
+          if (listErr) console.error('[create-seller-user] listUsers error:', listErr.message)
           const orphan = listData?.users?.find((u: any) => u.email === email)
           if (orphan) {
             console.log('[create-seller-user] Órfão encontrado em auth.users:', orphan.id)
