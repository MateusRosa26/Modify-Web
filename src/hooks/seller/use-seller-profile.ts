import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@lib/supabase";
import { useAuthSupabase } from "@hooks/auth/use-auth-supabase";

export interface SellerProfile {
  id: string;
  user_id: string;
  brand_name: string;
  bio: string;
  slug?: string;
  profile_image?: string;
  cover_image?: string;
  banner_2?: string;
  banner_3?: string;
  vertical_banner?: string;
  lead_time_days: number;
  specializations: string[];
  average_rating: number;
  total_orders: number;
  completed_orders: number;
  total_reviews: number;
  is_verified: boolean;
  is_active: boolean;
  is_accepting_orders: boolean;
  blocked_carriers: string[];
  abandoned_cart_coupon_enabled: boolean;
  abandoned_cart_coupon_id: string | null;
  approval_status: 'pending' | 'approved' | 'rejected';
  approved_at: string | null;
  rejected_at: string | null;
  reviewed_by: string | null;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface UpdateSellerProfileData {
  brand_name?: string;
  bio?: string;
  slug?: string;
  profile_image?: string;
  cover_image?: string;
  banner_2?: string;
  banner_3?: string;
  vertical_banner?: string;
  lead_time_days?: number;
  specializations?: string[];
  blocked_carriers?: string[];
  abandoned_cart_coupon_enabled?: boolean;
  abandoned_cart_coupon_id?: string | null;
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
      console.log("🔄 [UPDATE PROFILE] Iniciando atualização do perfil com:", updates);

      if (!user) {
        console.error("❌ [UPDATE PROFILE] Usuário não autenticado");
        throw new Error("Usuário não autenticado");
      }

      // Não precisamos verificar sellerProfile aqui, pois podemos atualizar mesmo se não estiver carregado
      // A verificação será feita pelo banco de dados (se o registro existe)

      // Preparar dados de atualização, removendo campos undefined
      const updateData: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
      };

      if (updates.brand_name !== undefined) updateData.brand_name = updates.brand_name;
      if (updates.bio !== undefined) updateData.bio = updates.bio;
      if (updates.slug !== undefined) updateData.slug = updates.slug;
      if (updates.profile_image !== undefined) updateData.profile_image = updates.profile_image;
      if (updates.cover_image !== undefined) updateData.cover_image = updates.cover_image;
      if (updates.banner_2 !== undefined) updateData.banner_2 = updates.banner_2;
      if (updates.banner_3 !== undefined) updateData.banner_3 = updates.banner_3;
      if (updates.vertical_banner !== undefined) updateData.vertical_banner = updates.vertical_banner;
      if (updates.lead_time_days !== undefined) updateData.lead_time_days = updates.lead_time_days;
      if (updates.specializations !== undefined) updateData.specializations = updates.specializations;
      if (updates.blocked_carriers !== undefined) updateData.blocked_carriers = updates.blocked_carriers;
      if (updates.abandoned_cart_coupon_enabled !== undefined) updateData.abandoned_cart_coupon_enabled = updates.abandoned_cart_coupon_enabled;
      if (updates.abandoned_cart_coupon_id !== undefined) updateData.abandoned_cart_coupon_id = updates.abandoned_cart_coupon_id;

      console.log("📝 [UPDATE PROFILE] Dados que serão enviados ao banco:", updateData);

      const { data, error } = await supabase
        .from("seller_profiles")
        .update(updateData)
        .eq("user_id", user.id)
        .select()
        .single();

      if (error) {
        console.error("❌ [UPDATE PROFILE] Erro ao atualizar perfil do vendedor:", {
          error,
          message: error.message,
          details: error.details,
          hint: error.hint,
          code: error.code
        });
        throw new Error(`Erro ao atualizar perfil: ${error.message}`);
      }

      console.log("✅ [UPDATE PROFILE] Perfil do vendedor atualizado com sucesso:", data);
      return data as SellerProfile;
    },
    onSuccess: (data) => {
      console.log("✅ [UPDATE PROFILE] Cache atualizado");
      queryClient.setQueryData(["seller-profile", user?.id], data);
      queryClient.invalidateQueries({ queryKey: ["seller-profile", user?.id] });
    },
    onError: (error) => {
      console.error("❌ [UPDATE PROFILE] Erro na mutation:", error);
    },
  });

  // Upload de imagem (avatar, capa ou banner vertical)
  const uploadImage = useMutation({
    mutationFn: async ({ 
      file, 
      type 
    }: { 
      file: File; 
      type: 'profile_image' | 'cover_image' | 'vertical_banner' 
    }) => {
      console.log(`🔄 [UPLOAD] Fazendo upload de ${type}...`, {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type,
        isFile: file instanceof File,
        isBlob: file instanceof Blob
      });

      if (!user) throw new Error("Usuário não autenticado");

      // Garantir que temos um tipo MIME válido
      let contentType = file.type;
      if (!contentType || !contentType.startsWith('image/')) {
        // Detectar tipo pela extensão
        const fileExt = file.name.split('.').pop()?.toLowerCase();
        contentType = fileExt === 'png' ? 'image/png' :
                     fileExt === 'jpg' || fileExt === 'jpeg' ? 'image/jpeg' :
                     fileExt === 'webp' ? 'image/webp' :
                     fileExt === 'gif' ? 'image/gif' : 'image/jpeg';
        console.log(`⚠️ [UPLOAD] Tipo detectado pela extensão (${fileExt}): ${contentType}`);
      }

      // Gerar nome único para o arquivo
      // Estrutura: seller-profiles/{user_id}/{type}_{timestamp}.{ext}
      // Isso permite que as políticas RLS funcionem corretamente
      const fileExt = file.name.split('.').pop();
      const fileName = `${type}_${Date.now()}.${fileExt}`;
      const filePath = `${user.id}/${fileName}`;

      console.log(`📤 [UPLOAD] Fazendo upload para: ${filePath} com Content-Type: ${contentType}`);

      // Usar o mesmo método que usamos para produtos: FETCH DIRETO
      // Isso evita problemas de serialização do SDK
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        throw new Error('Sessão não encontrada');
      }

      // Converter File para Blob com tipo correto
      const blob = new Blob([file], { type: contentType });
      
      // Bucket específico para imagens da loja (avatar e capa)
      const bucketName = 'seller-profiles';
      const projectUrl = import.meta.env.VITE_SUPABASE_URL;
      const uploadUrl = `${projectUrl}/storage/v1/object/${bucketName}/${filePath}`;
      
      console.log(`📍 [UPLOAD] URL de upload:`, uploadUrl);
      console.log(`🔐 [UPLOAD] Token:`, session.access_token.substring(0, 20) + '...');
      
      const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': contentType,
          'x-upsert': 'true'
        },
        body: blob
      });
      
      console.log(`📡 [UPLOAD] Response:`, response.status, response.statusText);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('❌ [UPLOAD] Erro no upload:', errorText);
        throw new Error(
          `Erro no upload de ${file.name}: ${response.status} - ${errorText}`
        );
      }
      
      const uploadData = await response.json();
      console.log('✅ [UPLOAD] Upload OK:', uploadData.Key || filePath);

      // Obter URL pública do bucket seller-profiles
      const { data: { publicUrl } } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath);

      console.log(`✅ [UPLOAD] URL pública gerada para ${type}:`, publicUrl);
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
      type: 'profile_image' | 'cover_image' | 'vertical_banner' 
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
