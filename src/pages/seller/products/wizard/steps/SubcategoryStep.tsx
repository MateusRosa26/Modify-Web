import React from 'react';
import { useProductSubcategories } from '@hooks/product/use-product-categories';

// Imports dos ícones de subcategorias - Blusas e Camisas
import BlusaFemininaIcon from '@assets/Icons/Subcategorias/Blusas e Camisas/Blusa feminina.svg?url';
import CamisaCasualIcon from '@assets/Icons/Subcategorias/Blusas e Camisas/Camisa casual.svg?url';
import CamisaDeTimeIcon from '@assets/Icons/Subcategorias/Blusas e Camisas/Camisa de time.svg?url';
import CamisaSocialIcon from '@assets/Icons/Subcategorias/Blusas e Camisas/Camisa social.svg?url';

// Imports dos ícones de subcategorias - Bolsas e Acessórios
import AnelIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/anel.svg?url';
import BijuteriaIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/bijuteria.svg?url';
import BolsaIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/Bolsa.svg?url';
import BoneIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/Bone.svg?url';
import BrincoIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/Brinco.svg?url';
import CachecolIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/Cachecol.svg?url';
import CarteiraIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/carteira.svg?url';
import ChapeuIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/Chapeu.svg?url';
import CintoIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/cinto.svg?url';
import GorroIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/gorro.svg?url';
import GravataIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/Gravata.svg?url';
import JoiasIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/joias.svg?url';
import LuvaIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/luva.svg?url';
import MochilaIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/Mochila.svg?url';
import OculosIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/oculos.svg?url';
import RelogioIcon from '@assets/Icons/Subcategorias/Bolsas e Acessorios/relogio.svg?url';

// Imports dos ícones de subcategorias - Calçados
import BotaIcon from '@assets/Icons/Subcategorias/Calcados/bota.svg?url';
import ChineloIcon from '@assets/Icons/Subcategorias/Calcados/Chinelo.svg?url';
import MocassimIcon from '@assets/Icons/Subcategorias/Calcados/Mocassim.svg?url';
import PapeteIcon from '@assets/Icons/Subcategorias/Calcados/papete.svg?url';
import SaltoAltoIcon from '@assets/Icons/Subcategorias/Calcados/Salto alto.svg?url';
import SandaliaRasteiraIcon from '@assets/Icons/Subcategorias/Calcados/Sandalia rasteira.svg?url';
import SapatenisIcon from '@assets/Icons/Subcategorias/Calcados/sapatenis.svg?url';
import SapatoSocialIcon from '@assets/Icons/Subcategorias/Calcados/Sapato social.svg?url';
import ScarpinIcon from '@assets/Icons/Subcategorias/Calcados/scarpin.svg?url';
import TenisIcon from '@assets/Icons/Subcategorias/Calcados/Tenis.svg?url';

// Imports dos ícones de subcategorias - Calças (usando ícones da pasta Categorias)
import CalcaCargoIcon from '@assets/Icons/Categorias/Calca Cargo.svg?url';
import CalcaJeansIcon from '@assets/Icons/Categorias/Calca jeans.svg?url';
import CalcaMoletomIcon from '@assets/Icons/Categorias/Calca Moletom.svg?url';
import CalcaPantalonaIcon from '@assets/Icons/Categorias/Calca pantalona.svg?url';
import CalcaSarjaESocialIcon from '@assets/Icons/Categorias/Calca sarja e social.svg?url';
import LeggingIcon from '@assets/Icons/Categorias/legging.svg?url';

// Imports dos ícones de subcategorias - Camisetas e Tops
import BodyIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/Body.svg?url';
import CamisetaIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/Camiseta.svg?url';
import CroppedIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/Cropped.svg?url';
import MangaLongaIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/Manga longa.svg?url';
import OutrasCamisetasETopsIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/Outras Camisetas e tops.svg?url';
import PoloIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/Polo.svg?url';
import RegataIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/regata.svg?url';
import TopFemininoIcon from '@assets/Icons/Subcategorias/Camisetas e Tops/Top feminino.svg?url';

// Imports dos ícones de subcategorias - Casacos e Jaquetas
import BomberJacketIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Bomber jacket.svg?url';
import CasacoMoletomIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Casaco moletom.svg?url';
import CasacoTecnicoIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Casaco tecnico.svg?url';
import ColeteIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Colete.svg?url';
import FleeceIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/fleece.svg?url';
import JaquetaIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Jaqueta.svg?url';
import PaletoEBlazerIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Paleto e blazer.svg?url';
import PufferJacketIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Puffer jacket.svg?url';
import SegundaPeleIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Segunda pele.svg?url';
import SueterIcon from '@assets/Icons/Subcategorias/Casacos e Jaquetas/Sueter.svg?url';

// Imports dos ícones de subcategorias - Íntima e Homewear
import BodyIntimoIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Body intimo.svg?url';
import CalcinhaIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Calcinha.svg?url';
import CamisolaIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Camisola.svg?url';
import CuecaIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Cueca.svg?url';
import MeiaCalcaIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Meia calca.svg?url';
import MeiaIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Meia.svg?url';
import PantufaIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Pantufa.svg?url';
import PijamasIcon from '@assets/Icons/Subcategorias/Intima e Homewear/pijamas.svg?url';
import RobeIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Robe.svg?url';
import SutiaIcon from '@assets/Icons/Subcategorias/Intima e Homewear/Sutia.svg?url';

// Imports dos ícones de subcategorias - Macacões
import JardineiraIcon from '@assets/Icons/Subcategorias/Macacoes/Jardineira.svg?url';
import MacacaoIcon from '@assets/Icons/Subcategorias/Macacoes/macacao.svg?url';
import MacaquinhoIcon from '@assets/Icons/Subcategorias/Macacoes/macaquinho.svg?url';

// Imports dos ícones de subcategorias - Praia
import BikiniConjuntoIcon from '@assets/Icons/Subcategorias/Praia/bikini conjunto.svg?url';
import BikiniIcon from '@assets/Icons/Subcategorias/Praia/Bikini.svg?url';
import MaioDePraiaIcon from '@assets/Icons/Subcategorias/Praia/Maio de praia.svg?url';
import SaidaDePraiaIcon from '@assets/Icons/Subcategorias/Praia/saida de praia.svg?url';
import SungaIcon from '@assets/Icons/Subcategorias/Praia/Sunga.svg?url';

// Imports dos ícones de subcategorias - Saias
import SaiaCurtaIcon from '@assets/Icons/Subcategorias/Saias/Saia curta.svg?url';
import SaiaJeansIcon from '@assets/Icons/Subcategorias/Saias/Saia Jeans.svg?url';
import SaiaLapisIcon from '@assets/Icons/Subcategorias/Saias/Saia Lapis.svg?url';
import SaiaLongaIcon from '@assets/Icons/Subcategorias/Saias/Saia longa.svg?url';
import SaiaMidIcon from '@assets/Icons/Subcategorias/Saias/Saia mid.svg?url';
import SaiaPlissadaIcon from '@assets/Icons/Subcategorias/Saias/Saia plissada.svg?url';
import SaiaIcon from '@assets/Icons/Subcategorias/Saias/Saia.svg?url';

// Imports dos ícones de subcategorias - Shorts e Bermudas
import BermudaCargoIcon from '@assets/Icons/Subcategorias/Shorts e Bermudas/Bermuda cargo.svg?url';
import BermudaEsportivaIcon from '@assets/Icons/Subcategorias/Shorts e Bermudas/bermuda esportiva.svg?url';
import BermudaJeansIcon from '@assets/Icons/Subcategorias/Shorts e Bermudas/bermuda jeans.svg?url';
import BermudaMoletomIcon from '@assets/Icons/Subcategorias/Shorts e Bermudas/Bermuda moletom.svg?url';
import BermudaSarjaIcon from '@assets/Icons/Subcategorias/Shorts e Bermudas/Bermuda sarja.svg?url';
import ShortDePraiaIcon from '@assets/Icons/Subcategorias/Shorts e Bermudas/Short de praia.svg?url';

// Imports dos ícones de subcategorias - Vestidos
import VestidoCurtoIcon from '@assets/Icons/Subcategorias/Vestidos/Vestido curto.svg?url';
import VestidoDeFestaIcon from '@assets/Icons/Subcategorias/Vestidos/Vestido de festa.svg?url';
import VestidoLongoIcon from '@assets/Icons/Subcategorias/Vestidos/Vestido longo.svg?url';
import VestidoMidIcon from '@assets/Icons/Subcategorias/Vestidos/Vestido mid.svg?url';
import VestidoTranspassadoIcon from '@assets/Icons/Subcategorias/Vestidos/Vestido transpassado.svg?url';
import VestidoIcon from '@assets/Icons/Subcategorias/Vestidos/vestido.svg?url';

// Import do ícone de dica
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';

// Fallback
import OutrosIcon from '@assets/Icons/Subcategorias/Outros.svg?url';

interface StepProps {
  data: any; // Usar WizardData do useProductWizard
  onUpdate: (updates: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

// Função para normalizar nomes (remover acentos, converter para minúsculas, etc.)
const normalizeName = (name: string): string => {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .trim();
};

// Função para mapear o nome da subcategoria para o ícone SVG correspondente
const getSubcategoryIcon = (subcategoryName: string, categoryName?: string): string => {
  // Normaliza o nome da subcategoria e categoria
  const normalizedSub = normalizeName(subcategoryName);
  const normalizedCategory = categoryName ? normalizeName(categoryName) : '';
  
  // Detecta se estamos na categoria Shorts e Bermudas
  const isShortsEBermudas = (normalizedCategory.includes('short') || normalizedCategory.includes('shorts')) && 
                            (normalizedCategory.includes('bermuda') || normalizedCategory.includes('bermudas'));
  
  // Detecta se estamos na categoria Casacos e Jaquetas
  const isCasacosEJaquetas = (normalizedCategory.includes('casaco') || normalizedCategory.includes('casacos')) && 
                             (normalizedCategory.includes('jaqueta') || normalizedCategory.includes('jaquetas'));

  // Mapeamento específico para Shorts e Bermudas (prioriza sobre o mapeamento genérico)
  if (isShortsEBermudas) {
    const shortsBermudasMap: { [key: string]: string } = {
      'jeans': BermudaJeansIcon,
      'sarja': BermudaSarjaIcon,
      'moletom': BermudaMoletomIcon,
      'cargo': BermudaCargoIcon,
    };
    
    if (shortsBermudasMap[normalizedSub]) {
      return shortsBermudasMap[normalizedSub];
    }
  }

  // Mapeamento específico para Casacos e Jaquetas (prioriza sobre o mapeamento genérico)
  if (isCasacosEJaquetas) {
    const casacosEJaquetasMap: { [key: string]: string } = {
      'moletom': CasacoMoletomIcon,
    };
    
    if (casacosEJaquetasMap[normalizedSub]) {
      return casacosEJaquetasMap[normalizedSub];
    }
  }

  // Mapeamento completo de subcategorias para seus ícones
  // Organizado por categoria para facilitar manutenção
  const iconMap: { [key: string]: string } = {
    // Blusas e Camisas
    'blusa feminina': BlusaFemininaIcon,
    'camisa casual': CamisaCasualIcon,
    'camisa de time': CamisaDeTimeIcon,
    'camisa social': CamisaSocialIcon,
    
    // Bolsas e Acessórios
    'anel': AnelIcon,
    'aneis': AnelIcon,
    'bijuteria': BijuteriaIcon,
    'bolsa': BolsaIcon,
    'bone': BoneIcon,
    'brinco': BrincoIcon,
    'cachecol': CachecolIcon,
    'carteira': CarteiraIcon,
    'chapeu': ChapeuIcon,
    'cinto': CintoIcon,
    'gorro': GorroIcon,
    'gravata': GravataIcon,
    'joias': JoiasIcon,
    'luva': LuvaIcon,
    'mochila': MochilaIcon,
    'oculos': OculosIcon,
    'relogio': RelogioIcon,
    
    // Calçados
    'bota': BotaIcon,
    'chinelo': ChineloIcon,
    'mocassim': MocassimIcon,
    'papete': PapeteIcon,
    'salto alto': SaltoAltoIcon,
    'sandalia salto': SaltoAltoIcon,
    'sandalia rasteira': SandaliaRasteiraIcon,
    'sapatenis': SapatenisIcon,
    'sapato social': SapatoSocialIcon,
    'scarpin': ScarpinIcon,
    'tenis': TenisIcon,
    
    // Calças
    'calca cargo': CalcaCargoIcon,
    'cargo': CalcaCargoIcon,
    'calça cargo': CalcaCargoIcon,
    'calca jeans': CalcaJeansIcon,
    'jeans': CalcaJeansIcon,
    'calça jeans': CalcaJeansIcon,
    'calca jean': CalcaJeansIcon,
    'calça jean': CalcaJeansIcon,
    'calca moletom': CalcaMoletomIcon,
    'moletom': CalcaMoletomIcon,
    'calça moletom': CalcaMoletomIcon,
    'jogger': CalcaMoletomIcon,
    'calca pantalona': CalcaPantalonaIcon,
    'pantalona': CalcaPantalonaIcon,
    'calça pantalona': CalcaPantalonaIcon,
    'calca sarja e social': CalcaSarjaESocialIcon,
    'calça sarja e social': CalcaSarjaESocialIcon,
    'sarja': CalcaSarjaESocialIcon,
    'social': CalcaSarjaESocialIcon,
    'calca sarja': CalcaSarjaESocialIcon,
    'calça sarja': CalcaSarjaESocialIcon,
    'calca social': CalcaSarjaESocialIcon,
    'calça social': CalcaSarjaESocialIcon,
    'legging': LeggingIcon,
    
    // Camisetas e Tops
    'body': BodyIcon,
    'camiseta': CamisetaIcon,
    'cropped': CroppedIcon,
    'manga longa': MangaLongaIcon,
    'outras camisetas e tops': OutrasCamisetasETopsIcon,
    'polo': PoloIcon,
    'regata': RegataIcon,
    'top feminino': TopFemininoIcon,
    
    // Casacos e Jaquetas
    'bomber jacket': BomberJacketIcon,
    'jaqueta bomber': BomberJacketIcon,
    'casaco moletom': CasacoMoletomIcon,
    'casaco tecnico': CasacoTecnicoIcon,
    'casacos tecnicos': CasacoTecnicoIcon,
    'colete': ColeteIcon,
    'fleece': FleeceIcon,
    'jaqueta': JaquetaIcon,
    'paleto e blazer': PaletoEBlazerIcon,
    'puffer jacket': PufferJacketIcon,
    'jaqueta puffer': PufferJacketIcon,
    'segunda pele': SegundaPeleIcon,
    'sueter': SueterIcon,
    
    // Íntima e Homewear
    'body intimo': BodyIntimoIcon,
    'calcinha': CalcinhaIcon,
    'camisola': CamisolaIcon,
    'cueca': CuecaIcon,
    'meia calca': MeiaCalcaIcon,
    'meia': MeiaIcon,
    'pantufa': PantufaIcon,
    'pijamas': PijamasIcon,
    'robe': RobeIcon,
    'sutia': SutiaIcon,
    
    // Macacões
    'jardineira': JardineiraIcon,
    'macacao': MacacaoIcon,
    'macaquinho': MacaquinhoIcon,
    
    // Praia
    'bikini conjunto': BikiniConjuntoIcon,
    'bikini (conjunto)': BikiniConjuntoIcon,
    'biquini': BikiniConjuntoIcon,
    'biquini conjunto': BikiniConjuntoIcon,
    'bikini': BikiniIcon,
    'maio de praia': MaioDePraiaIcon,
    'saida de praia': SaidaDePraiaIcon,
    'sunga': SungaIcon,
    
    // Saias
    'saia curta': SaiaCurtaIcon,
    'saia jeans': SaiaJeansIcon,
    'saia lapis': SaiaLapisIcon,
    'saia longa': SaiaLongaIcon,
    'saia mid': SaiaMidIcon,
    'saia plissada': SaiaPlissadaIcon,
    'saia': SaiaIcon,
    
    // Shorts e Bermudas (apenas mapeamentos específicos, sem genéricos para evitar conflito com Calças)
    'bermuda cargo': BermudaCargoIcon,
    'bermuda esportiva': BermudaEsportivaIcon,
    'esportivo': BermudaEsportivaIcon,
    'bermuda jeans': BermudaJeansIcon,
    'bermuda moletom': BermudaMoletomIcon,
    'bermuda sarja': BermudaSarjaIcon,
    'short de praia': ShortDePraiaIcon,
    'praia': ShortDePraiaIcon,
    
    // Vestidos
    'vestido curto': VestidoCurtoIcon,
    'vestido de festa': VestidoDeFestaIcon,
    'vestido longo': VestidoLongoIcon,
    'vestido mid': VestidoMidIcon,
    'vestido transpassado': VestidoTranspassadoIcon,
    'vestido': VestidoIcon,
  };

  // Tenta encontrar o mapeamento exato
  if (iconMap[normalizedSub]) {
    return iconMap[normalizedSub];
  }

  // Tenta encontrar por correspondência parcial (prioriza correspondências mais longas/específicas)
  let bestMatch: { key: string; value: string; length: number } | null = null;
  for (const [key, value] of Object.entries(iconMap)) {
    if (normalizedSub.includes(key) || key.includes(normalizedSub)) {
      // Prioriza correspondências mais longas (mais específicas)
      if (!bestMatch || key.length > bestMatch.length) {
        bestMatch = { key, value, length: key.length };
      }
    }
  }
  
  if (bestMatch) {
    return bestMatch.value;
  }

  // Fallback: retorna um ícone padrão
  return OutrosIcon;
};

export const SubcategoryStep: React.FC<StepProps> = ({
  data,
  onUpdate
}) => {
  console.log('🔍 SubcategoryStep - data.categoryId:', data.categoryId);
  
  // Sempre chamar o hook, mesmo se categoryId for null (o hook já trata isso com enabled: !!categoryId)
  const { data: subcategories, isLoading: subcategoriesLoading, error: subcategoriesError } = useProductSubcategories(data.categoryId);

  const handleSubcategorySelect = (subcategoryId: string, subcategoryName: string) => {
    onUpdate({ 
      subcategoryId, 
      subcategoryName 
    });
  };

  // ✅ Returns condicionais primeiro
  if (!data.categoryId) {
    return (
      <div className="subcategory-step">
        <div className="step-header">
          <h3>Subcategoria</h3>
          <p>Por favor, selecione uma categoria primeiro</p>
        </div>
        <div className="error-message">
          <p>Nenhuma categoria foi selecionada. Por favor, volte e selecione uma categoria.</p>
        </div>
      </div>
    );
  }

  if (subcategoriesLoading) {
    return (
      <div className="subcategory-step">
        <div className="step-header">
          <h3>Subcategoria</h3>
          <p>Carregando subcategorias...</p>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
        </div>
      </div>
    );
  }

  if (subcategoriesError) {
    return (
      <div className="subcategory-step">
        <div className="step-header">
          <h3>Subcategoria</h3>
          <p>Erro ao carregar subcategorias</p>
        </div>
        <div className="error-message">
          <p>Erro: {subcategoriesError.message}</p>
        </div>
      </div>
    );
  }

  if (!subcategories || subcategories.length === 0) {
    return (
      <div className="subcategory-step">
        <div className="step-header">
          <h3>Subcategoria</h3>
          <p>Nenhuma subcategoria encontrada para esta categoria</p>
        </div>
        <div className="step-tip">
          <div className="tip-icon">ℹ️</div>
          <div className="tip-content">
            <strong>Info:</strong> Esta categoria não possui subcategorias. Você pode prosseguir.
          </div>
        </div>
      </div>
    );
  }

  // Função para ordenar subcategorias de "Camisetas e Tops"
  const sortCamisetasETops = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'camiseta': 1,
      'manga longa': 2,
      'regata': 3,
      'polo': 4,
      'top': 5,
      'top feminino': 5,
      'cropped': 6,
      'body': 7,
      'outro': 8,
      'outras camisetas e tops': 8,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Blusas e Camisas"
  const sortBlusasECamisas = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'camisa social': 1,
      'camisa casual': 2,
      'camisa de time': 3,
      'blusa': 4,
      'blusa feminina': 4,
      'outro': 5,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Calças"
  const sortCalcas = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'calca jeans': 1,
      'jeans': 1,
      'calca sarja e social': 2,
      'sarja': 2,
      'social': 3,
      'jogger': 4,
      'calca moletom': 5,
      'moletom': 5,
      'calca cargo': 6,
      'cargo': 6,
      'legging': 7,
      'calca pantalona': 8,
      'pantalona': 8,
      'outro': 9,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Shorts e Bermudas"
  const sortShortsEBermudas = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'bermuda jeans': 1,
      'jeans': 1,
      'bermuda sarja': 2,
      'sarja': 2,
      'bermuda moletom': 3,
      'moletom': 3,
      'bermuda esportiva': 4,
      'esportivo': 4,
      'short de praia': 5,
      'praia': 5,
      'bermuda cargo': 6,
      'cargo': 6,
      'outro': 7,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Praia"
  const sortPraia = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'bikini conjunto': 1,
      'bikini (conjunto)': 1,
      'biquini': 1,
      'biquini conjunto': 1,
      'biquini (conjunto)': 1,
      'maio de praia': 2,
      'maio': 2,
      'sunga': 3,
      'saida de praia': 4,
      'saida praia': 4,
      'outro': 5,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Casacos e Jaquetas"
  const sortCasacosEJaquetas = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'casaco moletom': 1,
      'moletom': 1,
      'jaqueta': 2,
      'bomber jacket': 3,
      'jaqueta bomber': 3,
      'puffer jacket': 4,
      'jaqueta puffer': 4,
      'paleto e blazer': 5,
      'colete': 6,
      'sueter': 7,
      'casaco tecnico': 8,
      'casacos tecnicos': 8,
      'fleece': 9,
      'segunda pele': 10,
      'outro': 11,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Macacões"
  const sortMacacoes = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'macacao': 1,
      'macaquinho': 2,
      'jardineira': 3,
      'outro': 4,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Calçados"
  // ORDEM CALÇADOS: TENIS, SAPATO SOCIAL, SAPATENIS, MOCASSIM, SCARPIN, SANDALIA SALTO, SANDALIA RASTEIRA, BOTA, CHINELO, PAPETE, OUTRO
  const sortCalcados = (subcategories: any[]) => {
    console.log('🔍 sortCalcados - Subcategorias recebidas:', subcategories.map(s => s.name));
    
    // Mapa de ordem customizada para calçados (nomes normalizados)
    const ORDER_MAP: { [key: string]: number } = {
      // 1. TENIS
      'tenis': 1,
      'tênis': 1,
      // 2. SAPATO SOCIAL
      'sapato social': 2,
      // 3. SAPATENIS
      'sapatenis': 3,
      'sapatênis': 3,
      // 4. MOCASSIM
      'mocassim': 4,
      'mocasém': 4,
      // 5. SCARPIN
      'scarpin': 5,
      // 6. SANDALIA SALTO
      'sandalia salto': 6,
      'sandália salto': 6,
      'salto alto': 6,
      'sandalia alto': 6,
      'sandália alto': 6,
      // 7. SANDALIA RASTEIRA
      'sandalia rasteira': 7,
      'sandália rasteira': 7,
      // 8. BOTA
      'bota': 8,
      // 9. CHINELO
      'chinelo': 9,
      // 10. PAPETE
      'papete': 10,
    };
    
    // Função auxiliar para obter a ordem de uma subcategoria
    const getOrder = (name: string): number => {
      const normalized = normalizeName(name);
      console.log(`🔍 getOrder - Nome original: "${name}", Normalizado: "${normalized}"`);
      
      // Verificar no mapa primeiro (match exato)
      if (ORDER_MAP[normalized]) {
        console.log(`  → Retornando ordem ${ORDER_MAP[normalized]} (match exato)`);
        return ORDER_MAP[normalized];
      }
      
      // Verificar match parcial (mais flexível)
      // 1. TENIS (verificar antes de sapatenis para evitar conflito)
      if ((normalized.includes('tenis') || normalized.includes('tênis')) && !normalized.includes('sapatenis') && !normalized.includes('sapatênis')) {
        console.log(`  → Retornando ordem 1 (Tenis)`);
        return 1;
      }
      
      // 2. SAPATO SOCIAL (deve ter ambas as palavras e não ser sapatenis)
      if (normalized.includes('sapato') && normalized.includes('social') && !normalized.includes('sapatenis') && !normalized.includes('sapatênis')) {
        console.log(`  → Retornando ordem 2 (Sapato Social)`);
        return 2;
      }
      
      // 3. SAPATENIS (verificar depois de tenis e sapato social)
      if (normalized.includes('sapatenis') || normalized.includes('sapatênis')) {
        console.log(`  → Retornando ordem 3 (Sapatenis)`);
        return 3;
      }
      
      // 4. MOCASSIM
      if (normalized.includes('mocassim') || normalized.includes('mocasém')) {
        console.log(`  → Retornando ordem 4 (Mocassim)`);
        return 4;
      }
      
      // 5. SCARPIN
      if (normalized.includes('scarpin')) {
        console.log(`  → Retornando ordem 5 (Scarpin)`);
        return 5;
      }
      
      // 6. SANDALIA SALTO (verificar antes de rasteira para garantir ordem correta)
      // Verificar se tem "sandalia" e ("salto" ou "alto") mas não "rasteira"
      if ((normalized.includes('sandalia') || normalized.includes('sandália')) && 
          (normalized.includes('salto') || normalized.includes('alto')) && 
          !normalized.includes('rasteira')) {
        console.log(`  → Retornando ordem 6 (Sandalia Salto)`);
        return 6;
      }
      
      // Também verificar apenas "salto alto" sem "sandalia" (caso o nome seja só "Salto Alto")
      if (normalized.includes('salto') && normalized.includes('alto') && !normalized.includes('rasteira')) {
        console.log(`  → Retornando ordem 6 (Salto Alto)`);
        return 6;
      }
      
      // 7. SANDALIA RASTEIRA (verificar depois de salto)
      if ((normalized.includes('sandalia') || normalized.includes('sandália')) && normalized.includes('rasteira')) {
        console.log(`  → Retornando ordem 7 (Sandalia Rasteira)`);
        return 7;
      }
      
      // 8. BOTA
      if (normalized.includes('bota')) {
        console.log(`  → Retornando ordem 8 (Bota)`);
        return 8;
      }
      
      // 9. CHINELO
      if (normalized.includes('chinelo')) {
        console.log(`  → Retornando ordem 9 (Chinelo)`);
        return 9;
      }
      
      // 10. PAPETE
      if (normalized.includes('papete')) {
        console.log(`  → Retornando ordem 10 (Papete)`);
        return 10;
      }
      
      // 11. OUTRO (padrão para qualquer outra)
      console.log(`  → Retornando ordem 11 (Outro/Default)`);
      return 11;
    };

    // Criar array com ordem para debug
    const withOrder = subcategories.map(sub => ({
      ...sub,
      order: getOrder(sub.name)
    }));
    
    console.log('🔍 sortCalcados - Subcategorias com ordem atribuída:', 
      withOrder.map(s => `"${s.name}" → ordem ${s.order}`));
    
    const sorted = [...subcategories].sort((a, b) => {
      const orderA = getOrder(a.name);
      const orderB = getOrder(b.name);
      
      if (orderA !== orderB) {
        console.log(`🔍 Comparando: "${a.name}" (ordem: ${orderA}) vs "${b.name}" (ordem: ${orderB}) → ${orderA < orderB ? 'A primeiro' : 'B primeiro'}`);
      }
      
      return orderA - orderB;
    });
    
    console.log('🔍 sortCalcados - Subcategorias ordenadas FINAL:', sorted.map((s, i) => `${i + 1}. ${s.name} (ordem: ${getOrder(s.name)})`));
    return sorted;
  };

  // Função para ordenar subcategorias de "Bolsas e Acessórios"
  const sortBolsasEAcessorios = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'bolsa': 1,
      'mochila': 2,
      'carteira': 3,
      'relogio': 4,
      'cinto': 5,
      'bone': 6,
      'chapeu e gorro': 7,
      'chapeu': 7,
      'gorro': 7,
      'cachecol': 8,
      'luva': 9,
      'oculos': 10,
      'joias': 11,
      'bijuteria': 12,
      'bijuterias': 12,
      'anel': 13,
      'aneis': 13,
      'gravata': 14,
      'outro': 15,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      
      // Verifica correspondência exata primeiro
      let orderA = orderMap[nameA] ?? 999;
      let orderB = orderMap[nameB] ?? 999;
      
      // Se não encontrou correspondência exata, tenta correspondência parcial
      if (orderA === 999) {
        for (const [key, value] of Object.entries(orderMap)) {
          if (nameA.includes(key) || key.includes(nameA)) {
            // Para "Chapéu e Gorro", verifica se contém ambas as palavras
            if (key === 'chapeu e gorro' && (!nameA.includes('chapeu') || !nameA.includes('gorro'))) continue;
            orderA = value;
            break;
          }
        }
      }
      
      if (orderB === 999) {
        for (const [key, value] of Object.entries(orderMap)) {
          if (nameB.includes(key) || key.includes(nameB)) {
            // Para "Chapéu e Gorro", verifica se contém ambas as palavras
            if (key === 'chapeu e gorro' && (!nameB.includes('chapeu') || !nameB.includes('gorro'))) continue;
            orderB = value;
            break;
          }
        }
      }
      
      return orderA - orderB;
    });
  };

  // Função para ordenar subcategorias de "Íntima e Homewear"
  const sortIntimaEHomewear = (subcategories: any[]) => {
    const orderMap: { [key: string]: number } = {
      'sutia': 1,
      'calcinha': 2,
      'cueca': 3,
      'body intimo': 4,
      'pijamas': 5,
      'pijama': 5,
      'camisola': 6,
      'robe': 7,
      'meia calca': 8,
      'pantufa': 9,
      'meia': 10,
      'meias': 10,
      'outro': 11,
    };

    return [...subcategories].sort((a, b) => {
      const nameA = normalizeName(a.name);
      const nameB = normalizeName(b.name);
      const orderA = orderMap[nameA] ?? 999;
      const orderB = orderMap[nameB] ?? 999;
      return orderA - orderB;
    });
  };

  // ✅ Ordenar subcategorias diretamente (sem useMemo para evitar problemas)
  let sortedSubcategories = subcategories || [];
  
  if (subcategories && subcategories.length > 0 && data.categoryName) {
    const normalizedCategoryName = normalizeName(data.categoryName || '');
    console.log('🔍 [ORDENACAO] Categoria normalizada:', normalizedCategoryName, 'Original:', data.categoryName);
    console.log('🔍 [ORDENACAO] Subcategorias recebidas do hook:', subcategories.map(s => s.name));
    
    const isCamisetasETops = normalizedCategoryName.includes('camiseta') && 
                             (normalizedCategoryName.includes('top') || normalizedCategoryName.includes('tops'));
    const isBlusasECamisas = (normalizedCategoryName.includes('blusa') || normalizedCategoryName.includes('blusas')) && 
                             (normalizedCategoryName.includes('camisa') || normalizedCategoryName.includes('camisas'));
    const isCalcas = normalizedCategoryName.includes('calca') || normalizedCategoryName.includes('calcas');
    const isShortsEBermudas = (normalizedCategoryName.includes('short') || normalizedCategoryName.includes('shorts')) && 
                             (normalizedCategoryName.includes('bermuda') || normalizedCategoryName.includes('bermudas'));
    const isPraia = normalizedCategoryName.includes('praia');
    const isCasacosEJaquetas = (normalizedCategoryName.includes('casaco') || normalizedCategoryName.includes('casacos')) && 
                               (normalizedCategoryName.includes('jaqueta') || normalizedCategoryName.includes('jaquetas'));
    const isMacacoes = normalizedCategoryName.includes('macacao') || normalizedCategoryName.includes('macacoes');
    const isCalcados = normalizedCategoryName.includes('calcado') || 
                       normalizedCategoryName.includes('calcados') || 
                       normalizedCategoryName.includes('calçado') || 
                       normalizedCategoryName.includes('calçados') ||
                       normalizedCategoryName === 'calcados' ||
                       normalizedCategoryName === 'calçados';
    const isBolsasEAcessorios = (normalizedCategoryName.includes('bolsa') || normalizedCategoryName.includes('bolsas')) && 
                               (normalizedCategoryName.includes('acessorio') || normalizedCategoryName.includes('acessorios'));
    const isIntimaEHomewear = (normalizedCategoryName.includes('intima') || normalizedCategoryName.includes('intimo')) && 
                              (normalizedCategoryName.includes('homewear') || normalizedCategoryName.includes('home'));
    
    // Log de debug para verificar detecção
    console.log('🔍 [DEBUG DETECÇÃO] Verificando categoria:', {
      normalizedCategoryName,
      isCalcados,
      isCamisetasETops,
      isBlusasECamisas,
      isCalcas,
      isShortsEBermudas,
      isPraia,
      isCasacosEJaquetas,
      isMacacoes,
      isBolsasEAcessorios,
      isIntimaEHomewear
    });
    
    if (isCamisetasETops) {
      sortedSubcategories = sortCamisetasETops(subcategories);
    } else if (isBlusasECamisas) {
      sortedSubcategories = sortBlusasECamisas(subcategories);
    } else if (isCalcas) {
      sortedSubcategories = sortCalcas(subcategories);
    } else if (isShortsEBermudas) {
      sortedSubcategories = sortShortsEBermudas(subcategories);
    } else if (isPraia) {
      sortedSubcategories = sortPraia(subcategories);
    } else if (isCasacosEJaquetas) {
      sortedSubcategories = sortCasacosEJaquetas(subcategories);
    } else if (isMacacoes) {
      sortedSubcategories = sortMacacoes(subcategories);
    } else if (isCalcados) {
      console.log('🔍 [DEBUG] ✅ DETECTOU CALÇADOS! Chamando sortCalcados para categoria:', data.categoryName);
      console.log('🔍 [DEBUG] Categoria normalizada:', normalizedCategoryName);
      console.log('🔍 [DEBUG] Subcategorias ANTES da ordenação:', subcategories.map((s, i) => `${i + 1}. ${s.name}`));
      sortedSubcategories = sortCalcados(subcategories);
      console.log('🔍 [DEBUG] Subcategorias DEPOIS da ordenação:', sortedSubcategories.map((s, i) => `${i + 1}. ${s.name}`));
      console.log('🔍 [DEBUG] Ordem esperada: 1.TENIS, 2.SAPATO SOCIAL, 3.SAPATENIS, 4.MOCASSIM, 5.SCARPIN, 6.SANDALIA SALTO, 7.SANDALIA RASTEIRA, 8.BOTA, 9.CHINELO, 10.PAPETE, 11.OUTRO');
      
      // Verificar se a ordenação foi aplicada corretamente
      const expectedOrder = ['Tenis', 'Sapato Social', 'Sapatenis', 'Mocassim', 'Scarpin', 'Sandalia Salto', 'Sandalia Rasteira', 'Bota', 'Chinelo', 'Papete'];
      const firstNames = sortedSubcategories.slice(0, 10).map(s => normalizeName(s.name));
      console.log('🔍 [DEBUG] Verificação de ordem:', {
        primeiros10: firstNames,
        esperado: expectedOrder.map(n => normalizeName(n))
      });
    } else if (isBolsasEAcessorios) {
      sortedSubcategories = sortBolsasEAcessorios(subcategories);
    } else if (isIntimaEHomewear) {
      sortedSubcategories = sortIntimaEHomewear(subcategories);
    } else {
      console.log('🔍 [DEBUG] ⚠️ Nenhuma categoria detectada! Usando ordem original.');
    }
    
    console.log('🔍 [ORDENACAO FINAL] Subcategorias que serão renderizadas:', sortedSubcategories.map(s => s.name));
  }

  return (
    <div className="subcategory-step">
      <div className="step-header">
        <h3>Subcategoria</h3>
        <p>Qual subcategoria melhor descreve seu produto?</p>
        <p className="step-description">
          Baseado na categoria <strong>{data.categoryName}</strong>, aqui estão as subcategorias disponíveis
        </p>
      </div>

      <div className="subcategory-options">
        {sortedSubcategories.map((subcategory) => {
          const iconPath = getSubcategoryIcon(subcategory.name, data.categoryName);
          return (
            <div 
              key={subcategory.id}
              className={`subcategory-option ${data.subcategoryId === subcategory.id ? 'selected' : ''}`}
              onClick={() => handleSubcategorySelect(subcategory.id, subcategory.name)}
            >
              <div className="subcategory-icon" style={{ width: '76px', height: '76px', minWidth: '76px', minHeight: '76px' }}>
                <img 
                  src={iconPath} 
                  alt={subcategory.name}
                  style={{ 
                    width: subcategory.name.toLowerCase().includes('segunda pele') ? '48px' : (subcategory.name.toLowerCase().includes('bikini') || subcategory.name.toLowerCase().includes('biquini') || subcategory.name.toLowerCase().includes('maio') || subcategory.name.toLowerCase().includes('maiô')) ? '42px' : '40px',
                    height: subcategory.name.toLowerCase().includes('segunda pele') ? '48px' : (subcategory.name.toLowerCase().includes('bikini') || subcategory.name.toLowerCase().includes('biquini') || subcategory.name.toLowerCase().includes('maio') || subcategory.name.toLowerCase().includes('maiô')) ? '42px' : '40px',
                    minWidth: subcategory.name.toLowerCase().includes('segunda pele') ? '48px' : (subcategory.name.toLowerCase().includes('bikini') || subcategory.name.toLowerCase().includes('biquini') || subcategory.name.toLowerCase().includes('maio') || subcategory.name.toLowerCase().includes('maiô')) ? '42px' : '40px',
                    minHeight: subcategory.name.toLowerCase().includes('segunda pele') ? '48px' : (subcategory.name.toLowerCase().includes('bikini') || subcategory.name.toLowerCase().includes('biquini') || subcategory.name.toLowerCase().includes('maio') || subcategory.name.toLowerCase().includes('maiô')) ? '42px' : '40px',
                    maxWidth: subcategory.name.toLowerCase().includes('segunda pele') ? '48px' : (subcategory.name.toLowerCase().includes('bikini') || subcategory.name.toLowerCase().includes('biquini') || subcategory.name.toLowerCase().includes('maio') || subcategory.name.toLowerCase().includes('maiô')) ? '42px' : '40px',
                    maxHeight: subcategory.name.toLowerCase().includes('segunda pele') ? '48px' : (subcategory.name.toLowerCase().includes('bikini') || subcategory.name.toLowerCase().includes('biquini') || subcategory.name.toLowerCase().includes('maio') || subcategory.name.toLowerCase().includes('maiô')) ? '42px' : '40px'
                  }}
                  onError={(e) => {
                    // Fallback caso o ícone não seja encontrado
                    const target = e.target as HTMLImageElement;
                    target.style.display = 'none';
                    const fallback = document.createElement('span');
                    fallback.textContent = '📦';
                    target.parentElement?.appendChild(fallback);
                  }}
                />
              </div>
              <div className="subcategory-info">
                <h4>{subcategory.name}</h4>
              </div>
            </div>
          );
        })}
      </div>

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica:</strong> Escolha a subcategoria mais específica para o seu produto. Isso ajuda os compradores a encontrá-lo mais facilmente.
        </div>
      </div>
    </div>
  );
};
