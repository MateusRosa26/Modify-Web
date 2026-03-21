import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import { useAuthSupabase } from "@hooks/auth/use-auth-supabase";

export interface UserPersonalData {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  birth_date: string;
  gender: "MASCULINO" | "FEMININO" | "PREFIRO_NAO_INFORMAR" | null;
  instagram_handle?: string | null;
  marketing_emails: boolean;
  email_notifications: boolean;
  is_email_verified: boolean;
  username: string;
  cpf: string;
  altura_cm?: number | null;
  peso_kg?: number | null;
  busto_cm?: number | null;
  cintura_cm?: number | null;
  quadril_cm?: number | null;
  fit_preference?: 'justo' | 'regular' | 'folgado' | null;
}

export interface UpdateUserPersonalData {
  first_name?: string;
  last_name?: string;
  phone?: string;
  birth_date?: string;
  gender?: "MASCULINO" | "FEMININO" | "PREFIRO_NAO_INFORMAR" | null;
  instagram_handle?: string | null;
  marketing_emails?: boolean;
  email_notifications?: boolean;
  cpf?: string;
  altura_cm?: number | null;
  peso_kg?: number | null;
  busto_cm?: number | null;
  cintura_cm?: number | null;
  quadril_cm?: number | null;
  fit_preference?: 'justo' | 'regular' | 'folgado' | null;
}

export function useUserPersonalData() {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();

  // Buscar dados pessoais do usuário
  const {
    data: personalData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["user-personal-data", user?.id],
    queryFn: async (): Promise<UserPersonalData | null> => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      const { data, error: dataError } = await supabase
        .from("users")
        .select(
          "id, first_name, last_name, email, phone, birth_date, gender, instagram_handle, marketing_emails, email_notifications, is_email_verified, username, cpf, altura_cm, peso_kg, busto_cm, cintura_cm, quadril_cm, fit_preference"
        )
        .eq("id", user.id)
        .single();

      if (dataError) {
        console.error("Erro ao buscar dados pessoais:", dataError);
        throw new Error("Erro ao buscar dados pessoais");
      }

      return data as UserPersonalData;
    },
    enabled: !!user?.id,
  });

  // Atualizar dados pessoais
  const updatePersonalData = useMutation({
    mutationFn: async (updates: UpdateUserPersonalData) => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      const { error: updateError } = await supabase
        .from("users")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (updateError) {
        console.error("Erro ao atualizar dados pessoais:", updateError);
        throw new Error("Erro ao atualizar dados pessoais");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-personal-data", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  return {
    personalData,
    isLoading,
    error,
    refetch,
    updatePersonalData,
  };
}

