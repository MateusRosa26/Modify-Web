import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { useAuthSupabase } from "../auth/use-auth-supabase";

export interface SellerProfile {
  id: string;
  user_id: string;
  brand_name: string;
  bio: string;
  profile_image?: string;
  cover_image?: string;
  lead_time_days: number;
  specializations: string[];                                                          
  average_rating: number;
  total_orders: number;
  completed_orders: number;
  total_reviews: number;
  is_verified: boolean;
  is_active: boolean;
  is_accepting_orders: boolean;
  created_at: string;
  updated_at: string;
}

export interface UpdateSellerProfileData {
  brand_name?: string;
  bio?: string;
  profile_image?: string;
  cover_image?: string;
  lead_time_days?: number;
  specializations?: string[];
}

export const useSellerProfile = () => {
  const queryClient = useQueryClient();
  const { user } = useAuthSupabase();

  // Buscar perfil do vendedor atual
  const {
    data: sellerProfile,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["seller-profile", user?.id],
    queryFn: async (): Promise<SellerProfile | null> => {
      console.log("🔍 Buscando perfil do vendedor...");

      if (!user) {
        console.log("❌ Usuário não autenticado");
        return null;
      }

      console.log("👤 Usuário autenticado:", user.id);

      const { data, error } = await supabase
        .from("seller_profiles")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (error) {
        // Se não encontrou perfil, retorna null (usuário pode não ser vendedor ainda)
        if (error.code === "PGRST116") {
          console.log("ℹ️ Perfil de vendedor não encontrado");
          return null;
        }
        
        console.log("❌ Erro ao buscar perfil do vendedor:", error);
        throw error;
      }

      console.log("✅ Perfil do vendedor encontrado:", data);
      return data as SellerProfile;
    },
    enabled: !!user,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Criar perfil de vendedor
  const createSellerProfile = useMutation({
    mutationFn: async (profileData: Omit<UpdateSellerProfileData, 'id' | 'user_id'>) => {
      console.log("🔄 Criando perfil do vendedor...");

      if (!user) throw new Error("Usuário não autenticado");

      const { data, error } = await supabase
        .from("seller_profiles")
        .insert({
          user_id: user.id,
          ...profileData,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        console.log("❌ Erro ao criar perfil do vendedor:", error);
        throw error;
      }

      console.log("✅ Perfil do vendedor criado:", data);
      return data as SellerProfile;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["seller-profile", user?.id], data);
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  // Atualizar perfil do vendedor
  const updateSellerProfile = useMutation({
    mutationFn: async (updates: UpdateSellerProfileData) => {
      console.log("🔄 Atualizando perfil do vendedor com:", updates);

      if (!user) throw new Error("Usuário não autenticado");
      if (!sellerProfile) throw new Error("Perfil do vendedor não encontrado");

      const { data, error } = await supabase
        .from("seller_profiles")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) {
        console.log("❌ Erro ao atualizar perfil do vendedor:", error);
        throw error;
      }

      console.log("✅ Perfil do vendedor atualizado:", data);
      return data as SellerProfile;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["seller-profile", user?.id], data);
    },
  });

  // Upload de imagem (avatar ou capa)
  const uploadImage = useMutation({
    mutationFn: async ({ 
      file, 
      type 
    }: { 
      file: File; 
      type: 'profile_image' | 'cover_image' 
    }) => {
      console.log(`🔄 Fazendo upload de ${type}...`);

      if (!user) throw new Error("Usuário não autenticado");

      // Gerar nome único para o arquivo
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}_${type}_${Date.now()}.${fileExt}`;
      const filePath = `seller-profiles/${fileName}`;

      // Upload para Supabase Storage
      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        console.log("❌ Erro no upload:", uploadError);
        throw uploadError;
      }

      // Obter URL pública
      const { data: { publicUrl } } = supabase.storage
        .from('images')
        .getPublicUrl(filePath);

      console.log(`✅ Upload de ${type} concluído:`, publicUrl);
      return publicUrl;
    },
  });

  // Atualizar imagem no perfil
  const updateImage = useMutation({
    mutationFn: async ({ 
      imageUrl, 
      type 
    }: { 
      imageUrl: string; 
      type: 'profile_image' | 'cover_image' 
    }) => {
      if (!user) throw new Error("Usuário não autenticado");

      const updateData = { [type]: imageUrl };
      
      const { data, error } = await supabase
        .from("seller_profiles")
        .update({
          ...updateData,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) {
        console.log(`❌ Erro ao atualizar ${type}:`, error);
        throw error;
      }

      console.log(`✅ ${type} atualizado:`, data);
      return data as SellerProfile;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["seller-profile", user?.id], data);
    },
  });

  return {
    // Dados
    sellerProfile,
    isLoading,
    error,
    refetch,
    
    // Ações
    createSellerProfile: createSellerProfile.mutate,
    createSellerProfileAsync: createSellerProfile.mutateAsync,
    isCreating: createSellerProfile.isPending,
    createError: createSellerProfile.error,
    
    updateSellerProfile: updateSellerProfile.mutate,
    updateSellerProfileAsync: updateSellerProfile.mutateAsync,
    isUpdating: updateSellerProfile.isPending,
    updateError: updateSellerProfile.error,
    
    uploadImage: uploadImage.mutate,
    uploadImageAsync: uploadImage.mutateAsync,
    isUploading: uploadImage.isPending,
    uploadError: uploadImage.error,
    
    updateImage: updateImage.mutate,
    updateImageAsync: updateImage.mutateAsync,
    isUpdatingImage: updateImage.isPending,
    updateImageError: updateImage.error,
  };
};
