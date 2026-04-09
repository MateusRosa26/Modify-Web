import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSellerProfile } from '@hooks/seller/use-seller-profile';
import { useSellerTags } from '@hooks/seller/use-seller-tags';
import { FiArrowLeft, FiCheck, FiX, FiEdit2 } from 'react-icons/fi';
import { AlertModal } from '@components/common/AlertModal/AlertModal';
import { compressImage, type ImageType } from '@utils/image-compression';
import { isValidSlugSegment, isReservedSlug } from '@utils/url';
import { supabase } from '@lib/supabase';
import s from './StoreSettings.module.css';

// Limite de entrada: 50MB (a compressão reduz drasticamente)
const MAX_RAW_SIZE = 50 * 1024 * 1024;
// Limite pós-compressão: 5MB (rede de segurança)
const MAX_COMPRESSED_SIZE = 5 * 1024 * 1024;

/** Ordem de exibição dos estilos principais (Estilos principais) */
const STYLE_TAG_DISPLAY_ORDER = [
  'casual',
  'praia',
  'streetwear',
  'minimalista',
  'fitness',
  'alfaiataria',
  'festa',
  'intima',
  'boho',
  'retro',
  'homewear',
  'luxo',
  'sustentavel',
  'dark',
  'y2k',
  'geek',
];

export const StoreSettings: React.FC = () => {
  const navigate = useNavigate();
  const { sellerProfile, isLoading: isLoadingProfile, refetch: refetchProfile, updateSellerProfileAsync, isUpdating, uploadImageAsync, isUploading } = useSellerProfile();
  const { tags, sellerTags, isLoading: isLoadingTags, addTag, removeTag, refetchSellerTags } = useSellerTags();

  const [brandName, setBrandName] = useState('');
  const [bio, setBio] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showTagSelector, setShowTagSelector] = useState(false);
  const [searchTag, setSearchTag] = useState('');
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [banner2Preview, setBanner2Preview] = useState<string | null>(null);
  const [banner3Preview, setBanner3Preview] = useState<string | null>(null);
  const [verticalBannerPreview, setVerticalBannerPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [banner2File, setBanner2File] = useState<File | null>(null);
  const [banner3File, setBanner3File] = useState<File | null>(null);
  const [verticalBannerFile, setVerticalBannerFile] = useState<File | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // Estados para modais
  const [successModal, setSuccessModal] = useState<{ isOpen: boolean; message: string }>({ isOpen: false, message: '' });
  const [errorModal, setErrorModal] = useState<{ isOpen: boolean; message: string }>({ isOpen: false, message: '' });

  // Estados para edição do slug
  const [slugEditMode, setSlugEditMode] = useState(false);
  const [slugInput, setSlugInput] = useState('');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'unavailable' | 'invalid'>('idle');
  const [slugError, setSlugError] = useState('');
  const [isSavingSlug, setIsSavingSlug] = useState(false);
  const slugDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const banner2InputRef = useRef<HTMLInputElement>(null);
  const banner3InputRef = useRef<HTMLInputElement>(null);
  const verticalBannerInputRef = useRef<HTMLInputElement>(null);

  // Forçar refetch ao montar o componente
  useEffect(() => {
    console.log('🔄 StoreSettings: Forçando refetch do perfil...');
    refetchProfile();
  }, []);

  // Carregar dados do perfil quando disponível
  useEffect(() => {
    if (sellerProfile) {
      console.log('📋 StoreSettings: Carregando dados do perfil:', sellerProfile);
      console.log('📋 StoreSettings: brand_name:', sellerProfile.brand_name);
      console.log('📋 StoreSettings: bio:', sellerProfile.bio);
      console.log('📋 StoreSettings: profile_image:', sellerProfile.profile_image);
      console.log('📋 StoreSettings: cover_image:', sellerProfile.cover_image);
      
      // Atualizar todos os estados
      const newBrandName = sellerProfile.brand_name || '';
      const newBio = sellerProfile.bio || '';
      const newAvatar = sellerProfile.profile_image || null;
      const newCover = sellerProfile.cover_image || null;
      const newVerticalBanner = sellerProfile.vertical_banner || null;
      const newBanner2 = sellerProfile.banner_2 || null;
      const newBanner3 = sellerProfile.banner_3 || null;

      setBrandName(newBrandName);
      setBio(newBio);

      // Só atualizar previews se não houver arquivo novo selecionado
      if (!avatarFile) setAvatarPreview(newAvatar);
      if (!coverFile) setCoverPreview(newCover);
      if (!banner2File) setBanner2Preview(newBanner2);
      if (!banner3File) setBanner3Preview(newBanner3);
      if (!verticalBannerFile) setVerticalBannerPreview(newVerticalBanner);
      
      console.log('✅ StoreSettings: Dados carregados no estado');
      console.log('✅ StoreSettings: brandName no estado:', newBrandName);
      console.log('✅ StoreSettings: bio no estado:', newBio.substring(0, 50));
      console.log('✅ StoreSettings: logoPreview no estado:', newAvatar ? 'existe' : 'null');
      console.log('✅ StoreSettings: coverPreview no estado:', newCover ? 'existe' : 'null');
      console.log('✅ StoreSettings: verticalBannerPreview no estado:', newVerticalBanner ? 'existe' : 'null');
    } else {
      console.log('⚠️ StoreSettings: sellerProfile ainda não carregado');
    }
  }, [sellerProfile, avatarFile, coverFile, banner2File, banner3File, verticalBannerFile]);

  // Carregar tags selecionadas quando mudarem
  useEffect(() => {
    console.log('📋 StoreSettings: Carregando tags selecionadas:', sellerTags);
    setSelectedTags(sellerTags);
  }, [sellerTags]);

  // Validação e verificação de disponibilidade do slug com debounce
  const validateAndCheckSlug = useCallback(async (value: string) => {
    if (!value) {
      setSlugStatus('idle');
      setSlugError('');
      return;
    }

    if (value.length < 3) {
      setSlugStatus('invalid');
      setSlugError('O slug deve ter no mínimo 3 caracteres.');
      return;
    }

    if (value.length > 60) {
      setSlugStatus('invalid');
      setSlugError('O slug deve ter no máximo 60 caracteres.');
      return;
    }

    if (!isValidSlugSegment(value)) {
      setSlugStatus('invalid');
      setSlugError('Use apenas letras minúsculas, números e hífens. Não pode começar ou terminar com hífen.');
      return;
    }

    if (isReservedSlug(value)) {
      setSlugStatus('invalid');
      setSlugError('Este slug é reservado pelo sistema e não pode ser utilizado.');
      return;
    }

    // Se é o mesmo slug atual, marcar como disponível sem verificar no banco
    if (value === (sellerProfile?.slug ?? '')) {
      setSlugStatus('available');
      setSlugError('');
      return;
    }

    setSlugStatus('checking');
    setSlugError('');

    try {
      const { data, error } = await supabase
        .from('seller_profiles')
        .select('id')
        .eq('slug', value)
        .neq('id', sellerProfile?.id ?? '')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSlugStatus('unavailable');
        setSlugError('Este slug já está em uso por outra loja.');
      } else {
        setSlugStatus('available');
        setSlugError('');
      }
    } catch {
      setSlugStatus('idle');
      setSlugError('Erro ao verificar disponibilidade. Tente novamente.');
    }
  }, [sellerProfile?.id, sellerProfile?.slug]);

  const handleSlugInputChange = (value: string) => {
    setSlugInput(value);

    if (slugDebounceRef.current) {
      clearTimeout(slugDebounceRef.current);
    }

    slugDebounceRef.current = setTimeout(() => {
      validateAndCheckSlug(value);
    }, 300);
  };

  const handleSlugEditStart = () => {
    setSlugInput(sellerProfile?.slug ?? '');
    setSlugStatus('idle');
    setSlugError('');
    setSlugEditMode(true);
  };

  const handleSlugEditCancel = () => {
    setSlugInput('');
    setSlugStatus('idle');
    setSlugError('');
    setSlugEditMode(false);
    if (slugDebounceRef.current) clearTimeout(slugDebounceRef.current);
  };

  const handleSlugSave = async () => {
    if (slugStatus !== 'available') return;
    if (!slugInput || slugInput === sellerProfile?.slug) {
      setSlugEditMode(false);
      return;
    }

    setIsSavingSlug(true);
    try {
      const oldSlug = sellerProfile?.slug;

      // Se havia slug anterior, registrar no slug_redirects
      if (oldSlug) {
        const { error: redirectError } = await supabase
          .from('slug_redirects')
          .insert({ old_slug: oldSlug, new_slug: slugInput, seller_id: sellerProfile?.id });

        if (redirectError) {
          console.error('Erro ao registrar redirect de slug:', redirectError);
          // Não bloquear o save por falha no redirect
        }
      }

      await updateSellerProfileAsync({ slug: slugInput });
      await refetchProfile();

      setSlugEditMode(false);
      setSlugInput('');
      setSlugStatus('idle');
      setSuccessModal({ isOpen: true, message: 'URL da loja atualizada com sucesso!' });
    } catch (error: any) {
      setErrorModal({ isOpen: true, message: `Erro ao salvar URL da loja: ${error?.message ?? 'Erro desconhecido'}` });
    } finally {
      setIsSavingSlug(false);
    }
  };

  // Filtrar tags baseado na busca
  const filteredTags = tags.filter(tag =>
    tag.label.toLowerCase().includes(searchTag.toLowerCase()) ||
    tag.value.toLowerCase().includes(searchTag.toLowerCase())
  );

  // Ordenar pela ordem dos estilos principais (Casual, Praia, Streetwear, ...)
  const sortedFilteredTags = [...filteredTags].sort((a, b) => {
    const indexA = STYLE_TAG_DISPLAY_ORDER.indexOf(a.value);
    const indexB = STYLE_TAG_DISPLAY_ORDER.indexOf(b.value);
    const orderA = indexA === -1 ? STYLE_TAG_DISPLAY_ORDER.length : indexA;
    const orderB = indexB === -1 ? STYLE_TAG_DISPLAY_ORDER.length : indexB;
    return orderA - orderB;
  });

  // Verificar se tag está selecionada
  const isTagSelected = (tagValue: string) => selectedTags.includes(tagValue);

  // Selecionar/deselecionar tag
  const toggleTag = async (tagValue: string) => {
    try {
      setMessage(null);
      
      if (isTagSelected(tagValue)) {
        // Remover tag
        console.log('🔄 Removendo tag:', tagValue);
        
        // Atualizar estado otimisticamente
        const previousTags = [...selectedTags];
        setSelectedTags(prev => prev.filter(t => t !== tagValue));
        
        try {
          await removeTag(tagValue, {
            onSuccess: () => {
              console.log('✅ Tag removida com sucesso');
              // Forçar atualização do estado após refetch
              setTimeout(() => {
                refetchSellerTags();
              }, 100);
            },
            onError: (error: any) => {
              console.error('❌ Erro ao remover tag:', error);
              // Reverter estado em caso de erro
              setSelectedTags(previousTags);
              setErrorModal({ isOpen: true, message: error.message || 'Erro ao remover tag' });
            }
          });
        } catch (error: any) {
          console.error('❌ Erro ao remover tag:', error);
          setSelectedTags(previousTags);
          setErrorModal({ isOpen: true, message: error.message || 'Erro ao remover tag' });
        }
      } else {
        // Adicionar tag (verificar limite)
        if (selectedTags.length >= 3) {
          return;
        }
        
        console.log('🔄 Adicionando tag:', tagValue);
        
        // Atualizar estado otimisticamente
        const previousTags = [...selectedTags];
        setSelectedTags(prev => [...prev, tagValue]);
        
        try {
          await addTag(tagValue, {
            onSuccess: () => {
              console.log('✅ Tag adicionada com sucesso');
              // Forçar atualização do estado após refetch
              setTimeout(() => {
                refetchSellerTags();
              }, 100);
            },
            onError: (error: any) => {
              console.error('❌ Erro ao adicionar tag:', error);
              // Reverter estado em caso de erro
              setSelectedTags(previousTags);
              setErrorModal({ isOpen: true, message: error.message || 'Erro ao adicionar tag' });
            }
          });
        } catch (error: any) {
          console.error('❌ Erro ao adicionar tag:', error);
          setSelectedTags(previousTags);
          setErrorModal({ isOpen: true, message: error.message || 'Erro ao adicionar tag' });
        }
      }
    } catch (error: any) {
      console.error('❌ Erro no toggleTag:', error);
      setErrorModal({ isOpen: true, message: error.message || 'Erro ao gerenciar tag' });
    }
  };

  // Handler genérico: valida, comprime para WebP e devolve File + preview
  const compressAndSet = async (
    file: File,
    compressionType: ImageType,
    setFile: (f: File) => void,
    setPreview: (url: string | null) => void,
    currentPreview: string | null,
    label: string,
  ) => {
    if (!file.type.startsWith('image/')) {
      setErrorModal({ isOpen: true, message: 'Por favor, selecione uma imagem' });
      return;
    }

    if (file.size > MAX_RAW_SIZE) {
      setErrorModal({ isOpen: true, message: `A imagem deve ter no máximo ${MAX_RAW_SIZE / 1024 / 1024}MB` });
      return;
    }

    try {
      console.log(`[STORE SETTINGS] Comprimindo ${label}: ${(file.size / 1024 / 1024).toFixed(2)}MB...`);
      const result = await compressImage(file, compressionType);
      console.log(`[STORE SETTINGS] ${label} comprimido: ${(result.size / 1024 / 1024).toFixed(2)}MB (${(result.compressionRatio * 100).toFixed(0)}% do original)`);

      if (result.size > MAX_COMPRESSED_SIZE) {
        setErrorModal({ isOpen: true, message: `Mesmo após compressão, a imagem ficou com ${(result.size / 1024 / 1024).toFixed(1)}MB. Tente uma imagem menor.` });
        return;
      }

      // Revogar Object URL anterior para evitar memory leak
      if (currentPreview?.startsWith('blob:')) {
        URL.revokeObjectURL(currentPreview);
      }

      setFile(result.file);
      setPreview(result.uri);
    } catch (error) {
      console.error(`[STORE SETTINGS] Erro ao comprimir ${label}:`, error);
      setErrorModal({ isOpen: true, message: `Erro ao processar imagem. Tente novamente.` });
    }
  };

  // Upload de logo
  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await compressAndSet(file, 'seller_avatar', setAvatarFile, setAvatarPreview, avatarPreview, 'logo');
  };

  // Upload de capa (banner horizontal 1)
  const handleCoverChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await compressAndSet(file, 'seller_cover', setCoverFile, setCoverPreview, coverPreview, 'banner 1');
  };

  // Upload de banner horizontal 2
  const handleBanner2Change = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await compressAndSet(file, 'seller_cover', setBanner2File, setBanner2Preview, banner2Preview, 'banner 2');
  };

  // Upload de banner horizontal 3
  const handleBanner3Change = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await compressAndSet(file, 'seller_cover', setBanner3File, setBanner3Preview, banner3Preview, 'banner 3');
  };

  // Upload de banner vertical
  const handleVerticalBannerChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await compressAndSet(file, 'seller_vertical_banner', setVerticalBannerFile, setVerticalBannerPreview, verticalBannerPreview, 'banner vertical');
  };

  // Salvar todas as alterações
  const handleSave = async () => {
    try {
      setMessage(null);

      // Validar nome da loja
      if (!brandName.trim()) {
        setErrorModal({ isOpen: true, message: 'O nome da loja é obrigatório' });
        return;
      }

      if (brandName.length > 70) {
        setErrorModal({ isOpen: true, message: 'O nome da loja deve ter no máximo 70 caracteres' });
        return;
      }

      // Validar descrição
      if (!bio.trim()) {
        setErrorModal({ isOpen: true, message: 'A descrição da loja é obrigatória' });
        return;
      }

      if (bio.length > 500) {
        setErrorModal({ isOpen: true, message: 'A descrição deve ter no máximo 500 caracteres' });
        return;
      }

      // Upload de logo se houver novo arquivo
      let avatarUrl = sellerProfile?.profile_image;
      if (avatarFile) {
        try {
          console.log('📤 [STORE SETTINGS] Fazendo upload do logo...');
          avatarUrl = await uploadImageAsync({ file: avatarFile, type: 'profile_image' });
          console.log('✅ [STORE SETTINGS] Logo upload concluído, URL:', avatarUrl);
          // Não precisamos chamar updateImageAsync aqui, vamos atualizar tudo junto no updateSellerProfileAsync
        } catch (error: any) {
          console.error('❌ [STORE SETTINGS] Erro ao fazer upload do logo:', error);
          setErrorModal({ 
            isOpen: true, 
            message: `Erro ao fazer upload do logo: ${error?.message || 'Erro desconhecido'}` 
          });
          return;
        }
      }

      // Upload de capa se houver novo arquivo
      let coverUrl = sellerProfile?.cover_image;
      if (coverFile) {
        try {
          console.log('📤 [STORE SETTINGS] Fazendo upload da capa...');
          coverUrl = await uploadImageAsync({ file: coverFile, type: 'cover_image' });
          console.log('✅ [STORE SETTINGS] Capa upload concluído, URL:', coverUrl);
          // Não precisamos chamar updateImageAsync aqui, vamos atualizar tudo junto no updateSellerProfileAsync
        } catch (error: any) {
          console.error('❌ [STORE SETTINGS] Erro ao fazer upload da capa:', error);
          setErrorModal({ 
            isOpen: true, 
            message: `Erro ao fazer upload da foto de capa: ${error?.message || 'Erro desconhecido'}` 
          });
          return;
        }
      }

      // Upload de banner 2 se houver novo arquivo
      let banner2Url = sellerProfile?.banner_2;
      if (banner2File) {
        try {
          banner2Url = await uploadImageAsync({ file: banner2File, type: 'cover_image' });
        } catch (error: any) {
          setErrorModal({ isOpen: true, message: `Erro ao fazer upload do banner 2: ${error?.message || 'Erro desconhecido'}` });
          return;
        }
      }

      // Upload de banner 3 se houver novo arquivo
      let banner3Url = sellerProfile?.banner_3;
      if (banner3File) {
        try {
          banner3Url = await uploadImageAsync({ file: banner3File, type: 'cover_image' });
        } catch (error: any) {
          setErrorModal({ isOpen: true, message: `Erro ao fazer upload do banner 3: ${error?.message || 'Erro desconhecido'}` });
          return;
        }
      }

      // Upload de banner vertical se houver novo arquivo ou se foi removido
      let verticalBannerUrl = sellerProfile?.vertical_banner;
      if (verticalBannerFile) {
        // Verificar se é uma remoção (arquivo vazio usado como flag)
        if (verticalBannerFile.size === 0 && verticalBannerFile.name === 'remove') {
          verticalBannerUrl = undefined; // Remover banner
        } else if (verticalBannerFile.size > 0) {
          try {
            console.log('📤 [STORE SETTINGS] Fazendo upload do banner vertical...');
            verticalBannerUrl = await uploadImageAsync({ file: verticalBannerFile, type: 'vertical_banner' });
            console.log('✅ [STORE SETTINGS] Banner vertical upload concluído, URL:', verticalBannerUrl);
          } catch (error: any) {
            console.error('❌ [STORE SETTINGS] Erro ao fazer upload do banner vertical:', error);
            setErrorModal({ 
              isOpen: true, 
              message: `Erro ao fazer upload do banner vertical: ${error?.message || 'Erro desconhecido'}` 
            });
            return;
          }
        }
      }

      // Atualizar perfil com todos os dados de uma vez (incluindo imagens, nome e descrição)
      try {
        const updateData: any = {
          brand_name: brandName.trim(),
          bio: bio.trim(),
        };
        
        // Adicionar URLs das imagens apenas se foram atualizadas
        if (avatarUrl) updateData.profile_image = avatarUrl;
        if (coverUrl) updateData.cover_image = coverUrl;
        if (banner2Url !== undefined) updateData.banner_2 = banner2Url;
        if (banner3Url !== undefined) updateData.banner_3 = banner3Url;
        if (verticalBannerUrl !== undefined) updateData.vertical_banner = verticalBannerUrl;
        
        console.log('💾 [STORE SETTINGS] Salvando alterações do perfil:', updateData);
        
        await updateSellerProfileAsync(updateData);
        
        console.log('✅ [STORE SETTINGS] Perfil atualizado com sucesso!');
        setAvatarFile(null);
        setCoverFile(null);
        setBanner2File(null);
        setBanner3File(null);
        setVerticalBannerFile(null);
        
        // Forçar refetch do perfil para garantir que os dados estão atualizados
        await refetchProfile();
        
        // Mostrar modal de sucesso
        setSuccessModal({ isOpen: true, message: 'Alterações salvas com sucesso!' });
      } catch (error: any) {
        console.error('❌ [STORE SETTINGS] Erro ao salvar alterações:', error);
        setErrorModal({ 
          isOpen: true, 
          message: `Erro ao salvar alterações: ${error?.message || 'Erro desconhecido'}` 
        });
      }
    } catch (error) {
      console.error('Erro ao salvar:', error);
      setErrorModal({ isOpen: true, message: 'Erro ao salvar alterações. Tente novamente.' });
    }
  };

  if (isLoadingProfile && !sellerProfile) {
    return (
      <div className={s['store-settings-loading']}>
        <div className={s['loading-spinner']}></div>
        <p>Carregando...</p>
      </div>
    );
  }

  if (!isLoadingProfile && !sellerProfile) {
    return (
      <div className={s['store-settings-error']}>
        <p>Perfil de vendedor não encontrado</p>
        <button onClick={() => navigate('/vendedor')}>Voltar</button>
      </div>
    );
  }

  return (
    <div className={s['store-settings']}>
      <div className={s['store-settings-container']}>
        {/* Header */}
        <div className={s['store-settings-header']}>
          <button 
            className={s['btn-back']}
            onClick={() => navigate('/vendedor')}
          >
            <FiArrowLeft /> Voltar
          </button>
          <div className={s['header-content']}>
            <div className={s['header-title-group']}>
              <h1>Minha Loja</h1>
            </div>
          </div>
        </div>

        {/* Mensagem de feedback */}
        {message && (
          <div className={`${s['message']} ${s[message.type]}`}>
            {message.text}
          </div>
        )}

        {/* Conteúdo Principal - Grid Layout */}
        <div className={s['store-settings-content']}>
          {/* Visual da Loja */}
          <section className={s['store-visual-section']}>
            <h2>Visual da Loja</h2>
            
            <div className={s['images-grid']}>
              {/* Logo da Loja */}
              <div className={s['image-upload-group']}>
                <label>Logo</label>
                <div className={s['image-upload-container']}>
                  <div className={s['avatar-preview']}>
                    {avatarPreview ? (
                      <img 
                        src={avatarPreview} 
                        alt="Logo da loja" 
                        onError={() => {
                          console.error('❌ Erro ao carregar logo:', avatarPreview);
                          setAvatarPreview(null);
                        }}
                      />
                    ) : (
                      <div className={s['placeholder']}>Sem logo</div>
                    )}
                  </div>
                  <button
                    className={s['change-image-btn']}
                    onClick={() => avatarInputRef.current?.click()}
                  >
                    {avatarPreview ? 'Editar Logo' : 'Adicionar Logo'}
                  </button>
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    style={{ display: 'none' }}
                  />
                </div>
              </div>

              {/* Banners Horizontais (até 3 rotativos) */}
              <div className={`${s['image-upload-group']} ${s['horizontal-banners-group']}`}>
                <label>Banners Horizontais</label>
                <div className={s['horizontal-banners-row']}>
                  {/* Banner 1 */}
                  <div className={s['image-upload-container']}>
                    <div className={s['cover-preview']}>
                      {coverPreview ? (
                        <img src={coverPreview} alt="Banner 1" onError={() => setCoverPreview(null)} />
                      ) : (
                        <div className={s['placeholder']}>Banner 1</div>
                      )}
                    </div>
                    <button className={s['change-image-btn']} onClick={() => coverInputRef.current?.click()}>
                      {coverPreview ? 'Editar' : 'Adicionar'}
                    </button>
                    <input ref={coverInputRef} type="file" accept="image/*" onChange={handleCoverChange} style={{ display: 'none' }} />
                  </div>
                  {/* Banner 2 */}
                  <div className={s['image-upload-container']}>
                    <div className={s['cover-preview']}>
                      {banner2Preview ? (
                        <img src={banner2Preview} alt="Banner 2" onError={() => setBanner2Preview(null)} />
                      ) : (
                        <div className={s['placeholder']}>Banner 2</div>
                      )}
                    </div>
                    <button className={s['change-image-btn']} onClick={() => banner2InputRef.current?.click()}>
                      {banner2Preview ? 'Editar' : 'Adicionar'}
                    </button>
                    <input ref={banner2InputRef} type="file" accept="image/*" onChange={handleBanner2Change} style={{ display: 'none' }} />
                  </div>
                  {/* Banner 3 */}
                  <div className={s['image-upload-container']}>
                    <div className={s['cover-preview']}>
                      {banner3Preview ? (
                        <img src={banner3Preview} alt="Banner 3" onError={() => setBanner3Preview(null)} />
                      ) : (
                        <div className={s['placeholder']}>Banner 3</div>
                      )}
                    </div>
                    <button className={s['change-image-btn']} onClick={() => banner3InputRef.current?.click()}>
                      {banner3Preview ? 'Editar' : 'Adicionar'}
                    </button>
                    <input ref={banner3InputRef} type="file" accept="image/*" onChange={handleBanner3Change} style={{ display: 'none' }} />
                  </div>
                </div>
              </div>

              {/* Banner Vertical (Opcional) */}
              <div className={s['image-upload-group']}>
                <label>Banner vertical</label>
                <div className={s['image-upload-container']}>
                  <div className={s['vertical-banner-preview']}>
                    {verticalBannerPreview ? (
                      <img 
                        src={verticalBannerPreview} 
                        alt="Banner vertical da loja" 
                        onError={() => {
                          console.error('❌ Erro ao carregar banner vertical:', verticalBannerPreview);
                          setVerticalBannerPreview(null);
                        }}
                      />
                    ) : (
                      <div className={s['placeholder']}>Sem banner vertical</div>
                    )}
                  </div>
                  <button
                    className={s['change-image-btn']}
                    onClick={() => verticalBannerInputRef.current?.click()}
                  >
                    {verticalBannerPreview ? 'Editar Banner' : 'Adicionar Banner'}
                  </button>
                  <input
                    ref={verticalBannerInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleVerticalBannerChange}
                    style={{ display: 'none' }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Informações + Tags + URL — layout 2 colunas */}
          <div className={s['info-grid']}>
          {/* Informações Básicas */}
          <section className={s['store-info-section']}>
            <h2>Informações Básicas</h2>

            {/* Nome da Loja */}
            <div className={s['form-group']}>
              <label htmlFor="brandName">
                Nome da Loja <span className={s['required']}>*</span>
              </label>
              <div className={s['input-with-counter']}>
                <input
                  id="brandName"
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  maxLength={70}
                  placeholder="Digite o nome da sua loja"
                  disabled={!sellerProfile}
                />
                <span className={s['char-counter']}>{brandName.length}/70</span>
              </div>
            </div>

            {/* Descrição da Loja */}
            <div className={s['form-group']}>
              <label htmlFor="bio">
                Descrição da Loja <span className={s['required']}>*</span>
              </label>
              <div className={s['textarea-with-counter']}>
                <textarea
                  id="bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  maxLength={500}
                  rows={6}
                  placeholder="Descreva sua loja, seus produtos e sua proposta de valor..."
                  disabled={!sellerProfile}
                />
                <span className={s['char-counter']}>{bio.length}/500</span>
              </div>
            </div>
          </section>

          {/* Coluna direita: Tags + URL */}
          <div className={s['info-grid-right']}>
          {/* Tags da Loja */}
          <section className={s['store-tags-section']}>
          <h2>Tags da Loja</h2>

          {/* Tags Selecionadas */}
          <div className={s['selected-tags']}>
            {selectedTags.length > 0 ? (
              selectedTags.map(tagValue => {
                const tag = tags.find(t => t.value === tagValue);
                return tag ? (
                  <div key={tag.id} className={`${s['tag-item']} ${s['selected']}`}>
                    <span>{tag.label}</span>
                    <button
                      className={s['remove-tag']}
                      onClick={() => toggleTag(tagValue)}
                      aria-label={`Remover tag ${tag.label}`}
                    >
                      ×
                    </button>
                  </div>
                ) : null;
              })
            ) : (
              <p className={s['no-tags']}>Nenhuma tag selecionada</p>
            )}
            <span className={s['tag-count']}>{selectedTags.length}/3</span>
          </div>

          {/* Botão Gerenciar Tags */}
          <button
            className={s['manage-tags-btn']}
            onClick={() => {
              console.log('🖱️ Clicou em Gerenciar tags');
              setShowTagSelector(true);
            }}
            disabled={isLoadingTags || !sellerProfile}
          >
            + Gerenciar tags
          </button>
        </section>

          {/* URL da Loja */}
          <section className={s['store-slug-section']}>
            <h2>URL da Loja</h2>

            {!slugEditMode ? (
              <div className={s['slug-display']}>
                <div className={s['slug-preview-row']}>
                  <span className={s['slug-preview-label']}>modifybr.com.br/loja/</span>
                  <span className={s['slug-preview-value']}>
                    {sellerProfile?.slug ?? <em className={s['slug-not-set']}>não definida</em>}
                  </span>
                </div>
                <button
                  className={s['slug-edit-btn']}
                  onClick={handleSlugEditStart}
                  disabled={!sellerProfile}
                  aria-label="Editar URL da loja"
                >
                  <FiEdit2 size={15} />
                  Editar URL
                </button>
              </div>
            ) : (
              <div className={s['slug-edit-wrapper']}>
                <p className={s['slug-warning']}>
                  Trocar a URL da loja pode afetar links externos. Links antigos serão redirecionados automaticamente.
                </p>

                <div className={s['slug-input-row']}>
                  <span className={s['slug-prefix']}>modifybr.com.br/loja/</span>
                  <div className={s['slug-input-container']}>
                    <input
                      type="text"
                      className={`${s['slug-input']} ${
                        slugStatus === 'available' ? s['slug-input--valid'] :
                        slugStatus === 'unavailable' || slugStatus === 'invalid' ? s['slug-input--invalid'] : ''
                      }`}
                      value={slugInput}
                      onChange={(e) => handleSlugInputChange(e.target.value.toLowerCase())}
                      placeholder="minha-loja"
                      maxLength={60}
                      disabled={isSavingSlug}
                      autoFocus
                    />
                    <div className={s['slug-status-icon']}>
                      {slugStatus === 'checking' && (
                        <span className={s['slug-spinner']} aria-label="Verificando..." />
                      )}
                      {slugStatus === 'available' && (
                        <FiCheck size={18} className={s['slug-icon--ok']} aria-label="Disponível" />
                      )}
                      {(slugStatus === 'unavailable' || slugStatus === 'invalid') && (
                        <FiX size={18} className={s['slug-icon--error']} aria-label="Indisponível" />
                      )}
                    </div>
                  </div>
                </div>

                {slugError && (
                  <p className={s['slug-error-msg']}>{slugError}</p>
                )}
                {slugStatus === 'available' && (
                  <p className={s['slug-ok-msg']}>Slug disponível.</p>
                )}

                <div className={s['slug-actions']}>
                  <button
                    className={s['slug-cancel-btn']}
                    onClick={handleSlugEditCancel}
                    disabled={isSavingSlug}
                  >
                    Cancelar
                  </button>
                  <button
                    className={s['slug-save-btn']}
                    onClick={handleSlugSave}
                    disabled={slugStatus !== 'available' || isSavingSlug}
                  >
                    {isSavingSlug ? 'Salvando...' : 'Salvar URL'}
                  </button>
                </div>
              </div>
            )}
          </section>
          </div>
          </div>
        </div>

        {/* Botão Salvar */}
        <div className={s['save-section']}>
          <button
            className={s['save-button']}
            onClick={handleSave}
            disabled={isUpdating || isUploading}
          >
            {isUpdating || isUploading ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>
      </div>

      {/* Modal de Seleção de Tags */}
      {showTagSelector && (
        <div className={s['tag-selector-modal']} onMouseDown={(e) => { if (e.target === e.currentTarget) setShowTagSelector(false); }}>
          <div className={s['tag-selector-content']} onMouseDown={(e) => e.stopPropagation()}>
            <div className={s['tag-selector-header']}>
              <button className={s['cancel-btn']} onClick={() => setShowTagSelector(false)}>
                Cancelar
              </button>
              <h3>Escolher Tags</h3>
              <button className={s['save-tags-btn']} onClick={() => setShowTagSelector(false)}>
                Salvar
              </button>
            </div>

            <div className={s['tag-search']}>
              <input
                type="text"
                placeholder="Buscar tags..."
                value={searchTag}
                onChange={(e) => setSearchTag(e.target.value)}
              />
            </div>

            {/* Tags Selecionadas no Modal */}
            {selectedTags.length > 0 && (
              <div className={s['modal-selected-tags']}>
                {selectedTags.map(tagValue => {
                  const tag = tags.find(t => t.value === tagValue);
                  return tag ? (
                    <div key={tag.id} className={s['modal-tag-item']}>
                      <span>{tag.label}</span>
                      <button
                        className={s['remove-tag-modal']}
                        onClick={() => toggleTag(tagValue)}
                        aria-label={`Remover tag ${tag.label}`}
                      >
                        ×
                      </button>
                    </div>
                  ) : null;
                })}
              </div>
            )}

            <div className={s['tag-list']}>
              {isLoadingTags ? (
                <p>Carregando tags...</p>
              ) : sortedFilteredTags.length === 0 ? (
                <p className={s['no-tags-found']}>Nenhuma tag encontrada</p>
              ) : (
                sortedFilteredTags.map(tag => {
                  const isSelected = isTagSelected(tag.value);
                  return (
                    <div
                      key={tag.id}
                      className={`${s['tag-item-selectable']} ${isSelected ? s['selected'] : ''}`}
                      onClick={() => {
                        console.log('🖱️ Clicou na tag:', tag.value, 'Selecionada:', isSelected);
                        toggleTag(tag.value);
                      }}
                    >
                      <span>{tag.label}</span>
                      {isSelected ? (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M20 6L9 17l-5-5" />
                        </svg>
                      ) : selectedTags.length >= 3 ? (
                        <span className={s['max-indicator']}>Limite atingido</span>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
            
            {selectedTags.length > 0 && (
              <div className={s['max-indicator']} style={{ padding: '12px', textAlign: 'center', marginTop: '8px' }}>
                {selectedTags.length}/3 tags selecionadas
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal de Sucesso */}
      <AlertModal
        isOpen={successModal.isOpen}
        type="success"
        title="Sucesso!"
        message={successModal.message}
        onClose={() => {
          setSuccessModal({ isOpen: false, message: '' });
          navigate('/vendedor');
        }}
        buttonText="OK"
        autoClose={false}
      />

      {/* Modal de Erro */}
      <AlertModal
        isOpen={errorModal.isOpen}
        type="error"
        title="Erro"
        message={errorModal.message}
        onClose={() => setErrorModal({ isOpen: false, message: '' })}
        buttonText="Fechar"
        autoClose={false}
      />
    </div>
  );
};

