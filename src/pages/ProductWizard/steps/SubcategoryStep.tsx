import React from 'react';
import { useProductSubcategories } from '../../../hooks/product/use-product-categories';

// Imports dos ícones de subcategorias - Blusas e Camisas
import BlusaFemininaIcon from '../../../assets/Icons/Subcategorias/Blusas e Camisas/Blusa feminina.svg?url';
import CamisaCasualIcon from '../../../assets/Icons/Subcategorias/Blusas e Camisas/Camisa casual.svg?url';
import CamisaDeTimeIcon from '../../../assets/Icons/Subcategorias/Blusas e Camisas/Camisa de time.svg?url';
import CamisaSocialIcon from '../../../assets/Icons/Subcategorias/Blusas e Camisas/Camisa social.svg?url';

// Imports dos ícones de subcategorias - Bolsas e Acessórios
import AnelIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/anel.svg?url';
import BijuteriaIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/bijuteria.svg?url';
import BolsaIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/Bolsa.svg?url';
import BoneIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/Bone.svg?url';
import BrincoIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/Brinco.svg?url';
import CachecolIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/Cachecol.svg?url';
import CarteiraIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/carteira.svg?url';
import ChapeuIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/Chapeu.svg?url';
import CintoIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/cinto.svg?url';
import GorroIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/gorro.svg?url';
import GravataIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/Gravata.svg?url';
import JoiasIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/joias.svg?url';
import LuvaIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/luva.svg?url';
import MochilaIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/Mochila.svg?url';
import OculosIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/oculos.svg?url';
import RelogioIcon from '../../../assets/Icons/Subcategorias/Bolsas e Acessorios/relogio.svg?url';

// Imports dos ícones de subcategorias - Calçados
import BotaIcon from '../../../assets/Icons/Subcategorias/Calcados/bota.svg?url';
import ChineloIcon from '../../../assets/Icons/Subcategorias/Calcados/Chinelo.svg?url';
import MocassimIcon from '../../../assets/Icons/Subcategorias/Calcados/Mocassim.svg?url';
import PapeteIcon from '../../../assets/Icons/Subcategorias/Calcados/papete.svg?url';
import SaltoAltoIcon from '../../../assets/Icons/Subcategorias/Calcados/Salto alto.svg?url';
import SandaliaRasteiraIcon from '../../../assets/Icons/Subcategorias/Calcados/Sandalia rasteira.svg?url';
import SapatenisIcon from '../../../assets/Icons/Subcategorias/Calcados/sapatenis.svg?url';
import SapatoSocialIcon from '../../../assets/Icons/Subcategorias/Calcados/Sapato social.svg?url';
import ScarpinIcon from '../../../assets/Icons/Subcategorias/Calcados/scarpin.svg?url';
import TenisIcon from '../../../assets/Icons/Subcategorias/Calcados/Tenis.svg?url';

// Imports dos ícones de subcategorias - Calças
import CalcaCargoIcon from '../../../assets/Icons/Subcategorias/Calcas/Calca Cargo.svg?url';
import CalcaJeansIcon from '../../../assets/Icons/Subcategorias/Calcas/Calca jeans.svg?url';
import CalcaMoletomIcon from '../../../assets/Icons/Subcategorias/Calcas/Calca Moletom.svg?url';
import CalcaPantalonaIcon from '../../../assets/Icons/Subcategorias/Calcas/Calca pantalona.svg?url';
import CalcaSarjaESocialIcon from '../../../assets/Icons/Subcategorias/Calcas/Calca sarja e social.svg?url';
import LeggingIcon from '../../../assets/Icons/Subcategorias/Calcas/legging.svg?url';

// Imports dos ícones de subcategorias - Camisetas e Tops
import BodyIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/Body.svg?url';
import CamisetaIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/Camiseta.svg?url';
import CroppedIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/Cropped.svg?url';
import MangaLongaIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/Manga longa.svg?url';
import OutrasCamisetasETopsIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/Outras Camisetas e tops.svg?url';
import PoloIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/Polo.svg?url';
import RegataIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/regata.svg?url';
import TopFemininoIcon from '../../../assets/Icons/Subcategorias/Camisetas e Tops/Top feminino.svg?url';

// Imports dos ícones de subcategorias - Casacos e Jaquetas
import BomberJacketIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Bomber jacket.svg?url';
import CasacoMoletomIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Casaco moletom.svg?url';
import CasacoTecnicoIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Casaco tecnico.svg?url';
import ColeteIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Colete.svg?url';
import FleeceIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/fleece.svg?url';
import JaquetaIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Jaqueta.svg?url';
import PaletoEBlazerIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Paleto e blazer.svg?url';
import PufferJacketIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Puffer jacket.svg?url';
import SegundaPeleIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Segunda pele.svg?url';
import SueterIcon from '../../../assets/Icons/Subcategorias/Casacos e Jaquetas/Sueter.svg?url';

// Imports dos ícones de subcategorias - Íntima e Homewear
import BodyIntimoIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Body intimo.svg?url';
import CalcinhaIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Calcinha.svg?url';
import CamisolaIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Camisola.svg?url';
import CuecaIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Cueca.svg?url';
import MeiaCalcaIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Meia calca.svg?url';
import MeiaIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Meia.svg?url';
import PantufaIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Pantufa.svg?url';
import PijamasIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/pijamas.svg?url';
import RobeIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Robe.svg?url';
import SutiaIcon from '../../../assets/Icons/Subcategorias/Intima e Homewear/Sutia.svg?url';

// Imports dos ícones de subcategorias - Macacões
import JardineiraIcon from '../../../assets/Icons/Subcategorias/Macacoes/Jardineira.svg?url';
import MacacaoIcon from '../../../assets/Icons/Subcategorias/Macacoes/macacao.svg?url';
import MacaquinhoIcon from '../../../assets/Icons/Subcategorias/Macacoes/macaquinho.svg?url';

// Imports dos ícones de subcategorias - Praia
import BikiniConjuntoIcon from '../../../assets/Icons/Subcategorias/Praia/bikini conjunto.svg?url';
import BikiniIcon from '../../../assets/Icons/Subcategorias/Praia/Bikini.svg?url';
import MaioDePraiaIcon from '../../../assets/Icons/Subcategorias/Praia/Maio de praia.svg?url';
import SaidaDePraiaIcon from '../../../assets/Icons/Subcategorias/Praia/saida de praia.svg?url';
import SungaIcon from '../../../assets/Icons/Subcategorias/Praia/Sunga.svg?url';

// Imports dos ícones de subcategorias - Saias
import SaiaCurtaIcon from '../../../assets/Icons/Subcategorias/Saias/Saia curta.svg?url';
import SaiaJeansIcon from '../../../assets/Icons/Subcategorias/Saias/Saia Jeans.svg?url';
import SaiaLapisIcon from '../../../assets/Icons/Subcategorias/Saias/Saia Lapis.svg?url';
import SaiaLongaIcon from '../../../assets/Icons/Subcategorias/Saias/Saia longa.svg?url';
import SaiaMidIcon from '../../../assets/Icons/Subcategorias/Saias/Saia mid.svg?url';
import SaiaPlissadaIcon from '../../../assets/Icons/Subcategorias/Saias/Saia plissada.svg?url';
import SaiaIcon from '../../../assets/Icons/Subcategorias/Saias/Saia.svg?url';

// Imports dos ícones de subcategorias - Shorts e Bermudas
import BermudaCargoIcon from '../../../assets/Icons/Subcategorias/Shorts e Bermudas/Bermuda cargo.svg?url';
import BermudaEsportivaIcon from '../../../assets/Icons/Subcategorias/Shorts e Bermudas/bermuda esportiva.svg?url';
import BermudaJeansIcon from '../../../assets/Icons/Subcategorias/Shorts e Bermudas/bermuda jeans.svg?url';
import BermudaMoletomIcon from '../../../assets/Icons/Subcategorias/Shorts e Bermudas/Bermuda moletom.svg?url';
import BermudaSarjaIcon from '../../../assets/Icons/Subcategorias/Shorts e Bermudas/Bermuda sarja.svg?url';
import ShortDePraiaIcon from '../../../assets/Icons/Subcategorias/Shorts e Bermudas/Short de praia.svg?url';

// Imports dos ícones de subcategorias - Vestidos
import VestidoCurtoIcon from '../../../assets/Icons/Subcategorias/Vestidos/Vestido curto.svg?url';
import VestidoDeFestaIcon from '../../../assets/Icons/Subcategorias/Vestidos/Vestido de festa.svg?url';
import VestidoLongoIcon from '../../../assets/Icons/Subcategorias/Vestidos/Vestido longo.svg?url';
import VestidoMidIcon from '../../../assets/Icons/Subcategorias/Vestidos/Vestido mid.svg?url';
import VestidoTranspassadoIcon from '../../../assets/Icons/Subcategorias/Vestidos/Vestido transpassado.svg?url';
import VestidoIcon from '../../../assets/Icons/Subcategorias/Vestidos/vestido.svg?url';

// Fallback
import OutrosIcon from '../../../assets/Icons/Subcategorias/Outros.svg?url';

// Import do ícone de dica
import DicaIcon from '../../../assets/Icons/Cadastro de Produto/Dica.svg?url';

// Imports dos ícones de Categorias para subcategorias de Calças
import CalcaJeansCategoriaIcon from '../../../assets/Icons/Categorias/Calca jeans.svg?url';
import CalcaSarjaESocialCategoriaIcon from '../../../assets/Icons/Categorias/Calca sarja e social.svg?url';
import CalcaMoletomCategoriaIcon from '../../../assets/Icons/Categorias/Calca Moletom.svg?url';
import CalcaCargoCategoriaIcon from '../../../assets/Icons/Categorias/Calca Cargo.svg?url';

// Imports dos ícones de Categorias para subcategorias de Shorts e Bermudas
import BermudaMoletomCategoriaIcon from '../../../assets/Icons/Categorias/Bermuda moletom.svg?url';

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
  // Normaliza o nome da subcategoria
  const normalizedSub = normalizeName(subcategoryName);
  const normalizedCategory = categoryName ? normalizeName(categoryName) : '';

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
    
    // Calças - usando ícones da pasta Categorias
    'calca cargo': CalcaCargoCategoriaIcon,
    'calca jeans': CalcaJeansCategoriaIcon,
    'calca moletom': CalcaMoletomCategoriaIcon,
    'calca sarja e social': CalcaSarjaESocialCategoriaIcon,
    'calca pantalona': CalcaPantalonaIcon,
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
    'moletom': CasacoMoletomIcon,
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
    
    // Shorts e Bermudas
    'bermuda cargo': BermudaCargoIcon,
    'cargo': BermudaCargoIcon,
    'bermuda esportiva': BermudaEsportivaIcon,
    'esportivo': BermudaEsportivaIcon,
    'bermuda jeans': BermudaJeansIcon,
    'jeans': BermudaJeansIcon,
    'bermuda moletom': BermudaMoletomIcon,
    'bermuda sarja': BermudaSarjaIcon,
    'sarja': BermudaSarjaIcon,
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

  // Verificação especial para subcategorias de Calças
  if (normalizedCategory.includes('calca') || normalizedCategory.includes('calças')) {
    if (normalizedSub === 'jeans' || normalizedSub.includes('jeans')) {
      return CalcaJeansCategoriaIcon;
    }
    if (normalizedSub === 'sarja' || normalizedSub.includes('sarja')) {
      return CalcaSarjaESocialCategoriaIcon;
    }
    if (normalizedSub === 'moletom' || normalizedSub === 'jogger' || normalizedSub.includes('moletom')) {
      return CalcaMoletomCategoriaIcon;
    }
    if (normalizedSub === 'cargo' || normalizedSub.includes('cargo')) {
      return CalcaCargoCategoriaIcon;
    }
    if (normalizedSub === 'social' || normalizedSub.includes('social')) {
      return CalcaSarjaESocialCategoriaIcon;
    }
  }

  // Verificação especial para subcategorias de Shorts e Bermudas
  if (normalizedCategory.includes('shorts') || normalizedCategory.includes('bermuda')) {
    if (normalizedSub === 'moletom' || normalizedSub.includes('moletom')) {
      return BermudaMoletomCategoriaIcon;
    }
  }

  // Tenta encontrar o mapeamento exato
  if (iconMap[normalizedSub]) {
    return iconMap[normalizedSub];
  }

  // Tenta encontrar por correspondência parcial
  for (const [key, value] of Object.entries(iconMap)) {
    if (normalizedSub.includes(key) || key.includes(normalizedSub)) {
      return value;
    }
  }

  // Fallback: retorna um ícone padrão
  return OutrosIcon;
};

// Ordens customizadas das subcategorias por categoria
const SUBCATEGORY_ORDERS: { [key: string]: string[] } = {
  'Camisetas e Tops': [
    'Camiseta',
    'Manga Longa',
    'Manga longa',
    'Regata',
    'Polo',
    'Top',
    'Cropped',
    'Body',
    'Outro',
    'Outras Camisetas e Tops'
  ],
  'Blusas e Camisas': [
    'Camisa Social',
    'Camisa social',
    'Camisa Casual',
    'Camisa casual',
    'Camisa de Time',
    'Camisa de time',
    'Blusa',
    'Blusa Feminina',
    'Blusa feminina',
    'Outro'
  ],
  'Calças': [
    'Jeans',
    'Calça Jeans',
    'Calca Jeans',
    'Sarja',
    'Calça Sarja e Social',
    'Calca sarja e social',
    'Social',
    'Jogger',
    'Moletom',
    'Calça Moletom',
    'Calca Moletom',
    'Cargo',
    'Calça Cargo',
    'Calca Cargo',
    'Legging',
    'Pantalona',
    'Calça Pantalona',
    'Calca Pantalona',
    'Outro'
  ],
  'Shorts e Bermudas': [
    'Jeans',
    'Bermuda Jeans',
    'Bermuda jeans',
    'Sarja',
    'Bermuda Sarja',
    'Bermuda sarja',
    'Moletom',
    'Bermuda Moletom',
    'Bermuda moletom',
    'Esportivo',
    'Bermuda Esportiva',
    'Bermuda esportiva',
    'Praia',
    'Short de Praia',
    'Short de praia',
    'Cargo',
    'Bermuda Cargo',
    'Bermuda cargo',
    'Outro'
  ],
  'Praia': [
    'Biquini (conjunto)',
    'Bikini Conjunto',
    'Bikini conjunto',
    'Biquini Conjunto',
    'Biquini conjunto',
    'Maio',
    'Maio de Praia',
    'Maio de praia',
    'Sunga',
    'Saida de Praia',
    'Saída de Praia',
    'Saida de praia',
    'Outro'
  ],
  'Casacos e Jaquetas': [
    'Moletom',
    'Casaco Moletom',
    'Casaco moletom',
    'Jaqueta',
    'Jaqueta Bomber',
    'Bomber Jacket',
    'Bomber jacket',
    'Jaqueta Puffer',
    'Puffer Jacket',
    'Puffer jacket',
    'Paleto e Blazer',
    'Paleto e blazer',
    'Colete',
    'Sueter',
    'Casacos Tecnicos',
    'Casaco Técnico',
    'Casaco tecnico',
    'Casaco Técnico',
    'Fleece',
    'Segunda pele',
    'Segunda Pele',
    'Outro'
  ],
  'Macacões': [
    'Macacao',
    'Macacão',
    'Macaquinho',
    'Jardineira',
    'Outro'
  ],
  'Calçados': [
    'Tenis',
    'Tênis',
    'Sapato Social',
    'Sapato social',
    'Sapatenis',
    'Mocassim',
    'Scarpin',
    'Sandalia Salto',
    'Sandália Salto',
    'Sandalia salto',
    'Salto Alto',
    'Salto alto',
    'Sandalia Rasteira',
    'Sandália Rasteira',
    'Sandalia rasteira',
    'Bota',
    'Chinelo',
    'Papete',
    'Outro'
  ],
  'Bolsas e Acessórios': [
    'Bolsa',
    'Mochila',
    'Carteira',
    'Relogio',
    'Relógio',
    'Cinto',
    'Bone',
    'Boné',
    'Chapeu e Gorro',
    'Chapeu',
    'Chapéu',
    'Gorro',
    'Cachecol',
    'Luva',
    'Oculos',
    'Óculos',
    'Joias',
    'Jóias',
    'Bijuterias',
    'Bijuteria',
    'Gravata',
    'Outro'
  ],
  'Íntima e Homewear': [
    'Sutia',
    'Sutiã',
    'Calcinha',
    'Cueca',
    'Body intimo',
    'Body Intimo',
    'Body Íntimo',
    'Pijama',
    'Pijamas',
    'Camisola',
    'Robe',
    'Meia Calça',
    'Meia calça',
    'Pantufa',
    'Meias',
    'Meia',
    'Outro'
  ]
};

// Função para normalizar o nome da categoria para fazer o match
const normalizeCategoryName = (categoryName: string): string => {
  return categoryName.toLowerCase().trim();
};

// Função para encontrar a ordem correta baseada no nome da categoria
const getOrderForCategory = (categoryName?: string): string[] | null => {
  if (!categoryName) return null;
  
  const normalized = normalizeCategoryName(categoryName);
  
  // Busca pela chave exata ou por correspondência parcial
  for (const [key, order] of Object.entries(SUBCATEGORY_ORDERS)) {
    const normalizedKey = normalizeCategoryName(key);
    if (normalized === normalizedKey || normalized.includes(normalizedKey) || normalizedKey.includes(normalized)) {
      return order;
    }
  }
  
  return null;
};

// Função para ordenar subcategorias conforme a ordem customizada
const sortSubcategoriesByCustomOrder = (subcategories: any[], categoryName?: string) => {
  if (!subcategories) return [];
  
  const order = getOrderForCategory(categoryName);
  
  if (!order) {
    // Se não houver ordem definida, retorna sem ordenação
    return subcategories;
  }
  
  return [...subcategories].sort((a, b) => {
    const normalizeName = (name: string) => name.toLowerCase().trim();
    
    const indexA = order.findIndex(
      orderName => normalizeName(orderName) === normalizeName(a.name)
    );
    const indexB = order.findIndex(
      orderName => normalizeName(orderName) === normalizeName(b.name)
    );
    
    // Se ambas estão na lista de ordem, ordena pela posição
    if (indexA !== -1 && indexB !== -1) {
      return indexA - indexB;
    }
    
    // Se apenas A está na lista, vem primeiro
    if (indexA !== -1) return -1;
    
    // Se apenas B está na lista, vem primeiro
    if (indexB !== -1) return 1;
    
    // Se nenhuma está na lista, mantém ordem original
    return 0;
  });
};

export const SubcategoryStep: React.FC<StepProps> = ({
  data,
  onUpdate
}) => {
  console.log('🔍 SubcategoryStep - data.categoryId:', data.categoryId);
  const { data: subcategories, isLoading: subcategoriesLoading, error: subcategoriesError } = useProductSubcategories(data.categoryId);

  const handleSubcategorySelect = (subcategoryId: string, subcategoryName: string) => {
    onUpdate({ 
      subcategoryId, 
      subcategoryName 
    });
  };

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

  // Ordenar subcategorias conforme a ordem customizada
  const sortedSubcategories = sortSubcategoriesByCustomOrder(subcategories || [], data.categoryName);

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
              <div className="subcategory-icon">
                <img 
                  src={iconPath} 
                  alt={subcategory.name}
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
