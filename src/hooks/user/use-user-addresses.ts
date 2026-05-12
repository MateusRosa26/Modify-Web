import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import { useAuthSupabase } from "@hooks/auth/use-auth-supabase";

export interface UserAddress {
  id: string;
  user_id: string;
  address_type: "HOME" | "WORK" | "BILLING" | "SHIPPING" | "OTHER";
  label: string | null;
  street_address: string;
  address_line_2: string | null;
  number: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  postal_code: string;
  country: string;
  is_default: boolean;
  is_active: boolean;
  recipient_name: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}

export interface CreateAddressData {
  label: string;
  street_address: string;
  number?: string;
  address_line_2?: string;
  neighborhood?: string;
  city: string;
  state: string;
  postal_code: string;
  country?: string;
  recipient_name?: string;
  is_default?: boolean;
  address_type?: "HOME" | "WORK" | "BILLING" | "SHIPPING" | "OTHER";
}

export interface UpdateAddressData extends Partial<CreateAddressData> {
  id: string;
}

export function useUserAddresses() {
  const { user } = useAuthSupabase();
  const queryClient = useQueryClient();

  // Buscar todos os endereços do usuário
  const {
    data: addresses,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["user-addresses", user?.id],
    queryFn: async (): Promise<UserAddress[]> => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      const { data, error: addressesError } = await supabase
        .from("addresses")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_active", true)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (addressesError) {
        console.error("Erro ao buscar endereços:", addressesError);
        throw new Error("Erro ao buscar endereços");
      }

      return (data as UserAddress[]) || [];
    },
    enabled: !!user?.id,
  });

  // Criar novo endereço
  const createAddress = useMutation({
    mutationFn: async (addressData: CreateAddressData) => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      // Se for definir como padrão, remover padrão dos outros
      if (addressData.is_default) {
        await supabase
          .from("addresses")
          .update({ is_default: false })
          .eq("user_id", user.id)
          .eq("is_default", true);
      }

      const { data, error: createError } = await supabase
        .from("addresses")
        .insert([
          {
            user_id: user.id,
            label: addressData.label,
            street_address: addressData.street_address,
            number: addressData.number?.trim() || null,
            address_line_2: addressData.address_line_2 || null,
            neighborhood: addressData.neighborhood?.trim() || null,
            city: addressData.city,
            state: addressData.state,
            postal_code: addressData.postal_code,
            country: addressData.country || "Brasil",
            recipient_name: addressData.recipient_name || null,
            is_default: addressData.is_default || false,
            is_active: true,
            address_type: addressData.address_type || "HOME",
          },
        ])
        .select()
        .single();

      if (createError) {
        console.error("Erro ao criar endereço:", createError);
        throw new Error("Erro ao criar endereço");
      }

      return data as UserAddress;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-addresses", user?.id] });
    },
  });

  // Atualizar endereço
  const updateAddress = useMutation({
    mutationFn: async (addressData: UpdateAddressData) => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      const { id, ...updateData } = addressData;

      // Se for definir como padrão, remover padrão dos outros
      if (updateData.is_default) {
        await supabase
          .from("addresses")
          .update({ is_default: false })
          .eq("user_id", user.id)
          .eq("is_default", true)
          .neq("id", id);
      }

      const { data, error: updateError } = await supabase
        .from("addresses")
        .update({
          ...updateData,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id)
        .eq("user_id", user.id)
        .select()
        .single();

      if (updateError) {
        console.error("Erro ao atualizar endereço:", updateError);
        throw new Error("Erro ao atualizar endereço");
      }

      return data as UserAddress;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-addresses", user?.id] });
    },
  });

  // Deletar endereço (soft delete)
  const deleteAddress = useMutation({
    mutationFn: async (addressId: string) => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      const { error: deleteError } = await supabase
        .from("addresses")
        .update({ is_active: false })
        .eq("id", addressId)
        .eq("user_id", user.id);

      if (deleteError) {
        console.error("Erro ao deletar endereço:", deleteError);
        throw new Error("Erro ao deletar endereço");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-addresses", user?.id] });
    },
  });

  // Definir endereço como padrão
  const setDefaultAddress = useMutation({
    mutationFn: async (addressId: string) => {
      if (!user?.id) {
        throw new Error("Usuário não autenticado");
      }

      // Remover padrão de todos os endereços
      await supabase
        .from("addresses")
        .update({ is_default: false })
        .eq("user_id", user.id)
        .eq("is_default", true);

      // Definir novo padrão
      const { error: updateError } = await supabase
        .from("addresses")
        .update({ is_default: true })
        .eq("id", addressId)
        .eq("user_id", user.id);

      if (updateError) {
        console.error("Erro ao definir endereço padrão:", updateError);
        throw new Error("Erro ao definir endereço padrão");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["user-addresses", user?.id] });
    },
  });

  return {
    addresses: addresses || [],
    isLoading,
    error,
    refetch,
    createAddress,
    updateAddress,
    deleteAddress,
    setDefaultAddress,
  };
}

