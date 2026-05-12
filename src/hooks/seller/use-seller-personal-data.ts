import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import { useAuthSupabase } from "@hooks/auth/use-auth-supabase";
import { validateStrongPassword } from "@utils/validation";

export interface SellerPersonalData {
  // Dados do usuário
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  cpf: string;
  birth_date?: string;
  
  // Dados do seller_profile
  instagram_handle?: string;
  cep?: string;
  endereco_completo?: string;
  cnpj?: string;
  brand_name?: string;
  inscricao_estadual_municipal?: string;
  
  // Dados do endereço (addresses)
  address?: {
    id: string;
    street_address: string;
    number?: string | null;
    address_line_2?: string;
    neighborhood?: string | null;
    city: string;
    state: string;
    postal_code: string;
    recipient_name?: string;
  };
  
  created_at: string;
  updated_at: string;
}

export interface UpdatePersonalData {
  // Dados pessoais
  first_name?: string;
  last_name?: string;
  phone?: string;
  
  // Dados do seller_profile
  instagram_handle?: string;
  brand_name?: string;
  inscricao_estadual_municipal?: string;
  
  // Dados de endereço
  cep?: string;
  street_address?: string;
  number?: string;
  address_line_2?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  recipient_name?: string;
}

export interface ChangePasswordData {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export const useSellerPersonalData = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  // Buscar dados pessoais completos do vendedor
  const {
    data: personalData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-personal-data", user?.id],
    queryFn: async (): Promise<SellerPersonalData | null> => {
      console.log("🔍 Buscando dados pessoais completos do vendedor...");

      if (!user) {
        console.log("❌ Usuário não autenticado");
        return null;
      }

      console.log("👤 Usuário autenticado:", user.id);

      // Buscar dados do usuário
      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("*")
        .eq("id", user.id)
        .single();

      if (userError) {
        console.log("❌ Erro ao buscar dados do usuário:", userError);
        throw userError;
      }

      // Buscar dados do seller_profile (maybeSingle para não falhar se não existir)
      const { data: sellerProfile } = await supabase
        .from("seller_profiles")
        .select("instagram_handle, cep, endereco_completo, cnpj, brand_name, inscricao_estadual_municipal")
        .eq("user_id", user.id)
        .maybeSingle();

      // Buscar endereço padrão: ordenar por mais recente e limitar 1 para evitar erro quando houver múltiplos defaults
      const { data: addressData } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_default", true)
        .eq("is_active", true)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      const combinedData: SellerPersonalData = {
        id: userData.id,
        user_id: userData.id,
        first_name: userData.first_name || "",
        last_name: userData.last_name || "",
        email: userData.email || "",
        phone: userData.phone || "",
        cpf: userData.cpf || "",
        birth_date: userData.birth_date || "",
        instagram_handle: sellerProfile?.instagram_handle || "",
        cep: sellerProfile?.cep || addressData?.postal_code || "",
        endereco_completo: sellerProfile?.endereco_completo || "",
        cnpj: sellerProfile?.cnpj || "",
        brand_name: sellerProfile?.brand_name || "",
        inscricao_estadual_municipal: sellerProfile?.inscricao_estadual_municipal || "",
        address: addressData ? {
          id: addressData.id,
          street_address: addressData.street_address || "",
          number: addressData.number ?? "",
          address_line_2: addressData.address_line_2 || "",
          neighborhood: addressData.neighborhood ?? "",
          city: addressData.city || "",
          state: addressData.state || "",
          postal_code: addressData.postal_code || "",
          recipient_name: addressData.recipient_name || "",
        } : undefined,
        created_at: userData.created_at,
        updated_at: userData.updated_at,
      };

      console.log("✅ Dados pessoais encontrados:", combinedData);
      return combinedData;
    },
    enabled: !!user,
    retry: false,
    staleTime: 0, // sempre refetch ao voltar na página para mostrar endereço atualizado
    refetchOnMount: "always",
  });

  // Atualizar dados pessoais
  const updatePersonalData = useMutation({
    mutationFn: async (updates: UpdatePersonalData) => {
      console.log("🔄 Atualizando dados pessoais com:", updates);

      if (!user) throw new Error("Usuário não autenticado");

      // Atualizar dados do usuário
      const userUpdates: any = {};
      if (updates.first_name !== undefined) userUpdates.first_name = updates.first_name;
      if (updates.last_name !== undefined) userUpdates.last_name = updates.last_name;
      if (updates.phone !== undefined) userUpdates.phone = updates.phone;

      if (Object.keys(userUpdates).length > 0) {
        const { error: userError } = await supabase
          .from("users")
          .update({
            ...userUpdates,
            updated_at: new Date().toISOString(),
          })
          .eq("id", user.id);

        if (userError) {
          console.log("❌ Erro ao atualizar dados do usuário:", userError);
          throw userError;
        }
      }

      // Atualizar seller_profile
      const sellerUpdates: any = {};
      if (updates.instagram_handle !== undefined) sellerUpdates.instagram_handle = updates.instagram_handle;
      if (updates.cep !== undefined) sellerUpdates.cep = updates.cep;
      if (updates.brand_name !== undefined) sellerUpdates.brand_name = updates.brand_name;
      if (updates.inscricao_estadual_municipal !== undefined) sellerUpdates.inscricao_estadual_municipal = updates.inscricao_estadual_municipal;

      if (Object.keys(sellerUpdates).length > 0) {
        const { error: sellerError } = await supabase
          .from("seller_profiles")
          .update({
            ...sellerUpdates,
            updated_at: new Date().toISOString(),
          })
          .eq("user_id", user.id);

        if (sellerError) {
          console.log("❌ Erro ao atualizar seller_profile:", sellerError);
          throw sellerError;
        }
      }

      // Atualizar ou criar endereço (usa maybeSingle para não dar erro quando ainda não existe endereço)
      const postalCode = (updates.postal_code ?? "").toString().replace(/\D/g, "").trim();
      const hasAddressFields =
        (updates.street_address ?? "").trim() !== "" ||
        (updates.city ?? "").trim() !== "" ||
        (updates.state ?? "").trim() !== "" ||
        postalCode !== "";
      if (hasAddressFields) {
        // Garantir que só exista um endereço default: buscar o atual (se houver)
        const { data: existingAddress } = await supabase
          .from("addresses")
          .select("id")
          .eq("user_id", user.id)
          .eq("is_default", true)
          .order("updated_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        const addressPayload: Record<string, unknown> = {
          user_id: user.id,
          street_address: (updates.street_address ?? "").trim() || "",
          number: (updates.number ?? "").trim() || null,
          address_line_2: (updates.address_line_2 ?? "").trim() || null,
          neighborhood: (updates.neighborhood ?? "").trim() || null,
          city: (updates.city ?? "").trim() || "",
          state: (updates.state ?? "").trim().toUpperCase() || "",
          postal_code: postalCode || "",
          recipient_name: (updates.recipient_name ?? "").trim() || null,
          is_default: true,
          is_active: true,
          updated_at: new Date().toISOString(),
        };

        if (existingAddress?.id) {
          const { error: addressError } = await supabase
            .from("addresses")
            .update(addressPayload)
            .eq("id", existingAddress.id);

          if (addressError) {
            console.error("❌ Erro ao atualizar endereço:", addressError);
            throw addressError;
          }
        } else {
          // Antes de inserir, tirar default de outros endereços do usuário (evitar múltiplos defaults)
          await supabase
            .from("addresses")
            .update({ is_default: false, updated_at: new Date().toISOString() })
            .eq("user_id", user.id);

          const insertPayload = {
            ...addressPayload,
            address_type: "HOME",
            country: "Brasil",
            created_at: new Date().toISOString(),
          };
          const { error: addressError } = await supabase
            .from("addresses")
            .insert(insertPayload);

          if (addressError) {
            console.error("❌ Erro ao criar endereço:", addressError);
            throw addressError;
          }
        }

        // Espelhar endereço em seller_addresses para cotação de frete e checkout (me-shipping-quote usa só essa tabela)
        const { data: sellerProfile } = await supabase
          .from("seller_profiles")
          .select("id")
          .eq("user_id", user.id)
          .maybeSingle();

        if (sellerProfile?.id) {
          const streetAddress = (updates.street_address ?? "").trim() || "";
          const city = (updates.city ?? "").trim() || "";
          const state = (updates.state ?? "").trim().toUpperCase() || "";
          const sellerAddressRow = {
            seller_id: sellerProfile.id,
            address_type: "WAREHOUSE" as const,
            street_address: streetAddress,
            number: (updates.number ?? "").trim() || null,
            address_line_2: (updates.address_line_2 ?? "").trim() || null,
            neighborhood: (updates.neighborhood ?? "").trim() || null,
            city,
            state,
            postal_code: postalCode || "",
            country: "Brasil",
            recipient_name: (updates.recipient_name ?? "").trim() || null,
            is_default: true,
            is_active: true,
            updated_at: new Date().toISOString(),
          };

          const { data: existingSellerAddr } = await supabase
            .from("seller_addresses")
            .select("id")
            .eq("seller_id", sellerProfile.id)
            .eq("is_default", true)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (existingSellerAddr?.id) {
            const { error: sellerAddrError } = await supabase
              .from("seller_addresses")
              .update(sellerAddressRow)
              .eq("id", existingSellerAddr.id);
            if (sellerAddrError) {
              console.error("❌ Erro ao atualizar seller_addresses:", sellerAddrError);
              throw sellerAddrError;
            }
          } else {
            await supabase
              .from("seller_addresses")
              .update({ is_default: false, updated_at: new Date().toISOString() })
              .eq("seller_id", sellerProfile.id);

            const { error: sellerAddrError } = await supabase
              .from("seller_addresses")
              .insert([
                {
                  ...sellerAddressRow,
                  created_at: new Date().toISOString(),
                },
              ]);
            if (sellerAddrError) {
              console.error("❌ Erro ao criar seller_addresses:", sellerAddrError);
              throw sellerAddrError;
            }
          }
        }

        // Fire-and-forget: buscar agencias proximas ao novo CEP
        // Nao bloqueia o save — roda em background
        if (postalCode) {
          supabase.functions.invoke('me-carrier-agencies', {
            body: { postal_code: postalCode },
          }).catch((err) => {
            console.warn("Erro ao buscar agencias (fire-and-forget):", err);
          });
        }
      }

      console.log("✅ Dados pessoais atualizados com sucesso");
      return true;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["seller-personal-data", user?.id] });
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  // Alterar senha
  const changePassword = useMutation({
    mutationFn: async (passwordData: ChangePasswordData) => {
      console.log("🔄 Alterando senha...");

      if (!user) throw new Error("Usuário não autenticado");

      // Validar confirmação de senha
      if (passwordData.newPassword !== passwordData.confirmPassword) {
        throw new Error("As senhas não coincidem");
      }

      // Validar força da nova senha usando validateStrongPassword
      const passwordValidation = validateStrongPassword(passwordData.newPassword);
      if (!passwordValidation.isValid) {
        throw new Error(passwordValidation.error || "Senha inválida");
      }

      // Validar senha atual
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: user.email!,
        password: passwordData.currentPassword,
      });

      if (signInError) {
        throw new Error("Senha atual incorreta");
      }

      // Atualizar senha (NÃO envia email - atualização direta)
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
    updatePersonalDataAsync: updatePersonalData.mutateAsync,
    isUpdating: updatePersonalData.isPending,
    updateError: updatePersonalData.error,
    
    changePassword: changePassword.mutate,
    changePasswordAsync: changePassword.mutateAsync,
    isChangingPassword: changePassword.isPending,
    changePasswordError: changePassword.error,
    
    // Métodos de refresh
    refetch,
  };
};
