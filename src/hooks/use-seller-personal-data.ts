import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuthSupabase } from "./use-auth-supabase";

export interface SellerPersonalData {
  id: string;
  user_id: string;
  phone: string;
  address: string;
  cep: string;
  first_name: string;
  last_name: string;
  email: string;
  created_at: string;
  updated_at: string;
}

export interface UpdatePersonalData {
  phone?: string;
  address?: string;
  cep?: string;
  first_name?: string;
  last_name?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
}

export const useSellerPersonalData = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  // Buscar dados pessoais do vendedor
  const {
    data: personalData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-personal-data", user?.id],
    queryFn: async (): Promise<SellerPersonalData | null> => {
      console.log("🔍 Buscando dados pessoais do vendedor...");

      if (!user) {
        console.log("❌ Usuário não autenticado");
        return null;
      }

      console.log("👤 Usuário autenticado:", user.id);

      const { data, error } = await supabase
        .from("users")
        .select("*")
        .eq("id", user.id)
        .single();

      if (error) {
        console.log("❌ Erro ao buscar dados pessoais:", error);
        throw error;
      }

      console.log("✅ Dados pessoais encontrados:", data);
      return data as SellerPersonalData;
    },
    enabled: !!user,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Atualizar dados pessoais
  const updatePersonalData = useMutation({
    mutationFn: async (updates: UpdatePersonalData) => {
      console.log("🔄 Atualizando dados pessoais com:", updates);

      if (!user) throw new Error("Usuário não autenticado");

      const { data, error } = await supabase
        .from("users")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id)
        .select()
        .single();

      if (error) {
        console.log("❌ Erro ao atualizar dados pessoais:", error);
        throw error;
      }

      console.log("✅ Dados pessoais atualizados:", data);
      return data as SellerPersonalData;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["seller-personal-data", user?.id], data);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  // Alterar senha
  const changePassword = useMutation({
    mutationFn: async (passwordData: ChangePasswordData) => {
      console.log("🔄 Alterando senha...");

      if (!user) throw new Error("Usuário não autenticado");

      // Verificar senha atual
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password: passwordData.currentPassword,
      });

      if (signInError) {
        throw new Error("Senha atual incorreta");
      }

      // Atualizar senha
      const { error: updateError } = await supabase.auth.updateUser({
        password: passwordData.newPassword,
      });

      if (updateError) {
        console.log("❌ Erro ao alterar senha:", updateError);
        throw updateError;
      }

      console.log("✅ Senha alterada com sucesso");
      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-personal-data"] });
    },
  });

  return {
    // Dados
    personalData,
    
    // Estados de carregamento
    isLoading,
    
    // Erros
    error,
    
    // Ações
    updatePersonalData: updatePersonalData.mutate,
    isUpdating: updatePersonalData.isPending,
    updateError: updatePersonalData.error,
    
    changePassword: changePassword.mutate,
    isChangingPassword: changePassword.isPending,
    changePasswordError: changePassword.error,
    
    // Métodos de refresh
    refetch,
  };
};
