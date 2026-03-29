import { useLocation } from 'react-router-dom';
import { useMemo } from 'react';
import type { BreadcrumbItem } from '@components/ui/Breadcrumb';

const GENDER_LABELS: Record<string, string> = {
  'moda-feminina': 'Moda Feminina',
  'moda-masculina': 'Moda Masculina',
  'moda-unisex': 'Moda Unisex',
};

const STATIC_BREADCRUMBS: Record<string, BreadcrumbItem[]> = {
  '/sobre': [{ label: 'Início', href: '/' }, { label: 'Sobre' }],
  '/faq': [{ label: 'Início', href: '/' }, { label: 'FAQ' }],
  '/contato': [{ label: 'Início', href: '/' }, { label: 'Contato' }],
  '/politica-de-trocas': [{ label: 'Início', href: '/' }, { label: 'Política de Trocas' }],
  '/lojas': [{ label: 'Início', href: '/' }, { label: 'Lojas' }],
  '/novidades': [{ label: 'Início', href: '/' }, { label: 'Novidades' }],
  '/tendencias': [{ label: 'Início', href: '/' }, { label: 'Tendências' }],
  '/promocoes': [{ label: 'Início', href: '/' }, { label: 'Promoções' }],
  '/blog': [{ label: 'Início', href: '/' }, { label: 'Blog' }],
};

const ACCOUNT_LABELS: Record<string, string> = {
  'dados-pessoais': 'Dados Pessoais',
  'pedidos': 'Pedidos',
  'enderecos': 'Endereços',
  'favoritos': 'Favoritos',
  'suporte': 'Suporte',
  'guia': 'Guia',
};

const SELLER_LABELS: Record<string, string> = {
  'pedidos': 'Pedidos',
  'produtos': 'Produtos',
  'avaliacoes': 'Avaliações',
  'estoque': 'Estoque',
  'cupons': 'Cupons',
  'configuracoes-da-loja': 'Configurações da Loja',
  'configuracoes-de-envio': 'Configurações de Envio',
  'integracoes': 'Integrações',
  'secoes-da-loja': 'Seções da Loja',
  'tabelas-de-medidas': 'Tabelas de Medidas',
  'dados-pessoais': 'Dados Pessoais',
  'analises': 'Análises',
  'suporte': 'Suporte',
  'guia': 'Guia',
};

interface DynamicData {
  categoryName?: string;
  subcategoryName?: string;
  productName?: string;
  storeName?: string;
  blogTitle?: string;
  styleName?: string;
}

export function useBreadcrumbs(dynamicData?: DynamicData): { items: BreadcrumbItem[]; isPublic: boolean } {
  const location = useLocation();
  const pathname = location.pathname;

  return useMemo(() => {
    // Pages without breadcrumbs
    if (pathname === '/' || pathname.startsWith('/busca')) {
      return { items: [], isPublic: true };
    }

    // Static pages
    const staticMatch = STATIC_BREADCRUMBS[pathname];
    if (staticMatch) {
      return { items: staticMatch, isPublic: true };
    }

    const segments = pathname.split('/').filter(Boolean);

    // Blog post: /blog/:slug
    if (segments[0] === 'blog' && segments.length === 2) {
      return {
        items: [
          { label: 'Início', href: '/' },
          { label: 'Blog', href: '/blog' },
          { label: dynamicData?.blogTitle || segments[1] },
        ],
        isPublic: true,
      };
    }

    // Stores by style: /lojas/:style
    if (segments[0] === 'lojas' && segments.length === 2) {
      return {
        items: [
          { label: 'Início', href: '/' },
          { label: 'Lojas', href: '/lojas' },
          { label: dynamicData?.styleName || segments[1] },
        ],
        isPublic: true,
      };
    }

    // Individual store: /loja/:slug, /loja/:slug/:cat, /loja/:slug/:cat/:subcat
    if (segments[0] === 'loja') {
      const items: BreadcrumbItem[] = [
        { label: 'Início', href: '/' },
        { label: 'Lojas', href: '/lojas' },
      ];
      if (segments.length >= 2) {
        const storeSlug = segments[1];
        if (segments.length === 2) {
          items.push({ label: dynamicData?.storeName || storeSlug });
        } else {
          items.push({ label: dynamicData?.storeName || storeSlug, href: `/loja/${storeSlug}` });
          if (segments.length === 3) {
            items.push({ label: dynamicData?.categoryName || segments[2] });
          } else if (segments.length >= 4) {
            items.push({ label: dynamicData?.categoryName || segments[2], href: `/loja/${storeSlug}/${segments[2]}` });
            items.push({ label: dynamicData?.subcategoryName || segments[3] });
          }
        }
      }
      return { items, isPublic: true };
    }

    // Catalog: /:gender, /:gender/:cat, /:gender/:cat/:subcat, /:gender/:cat/:subcat/:product
    const genderLabel = GENDER_LABELS[segments[0]];
    if (genderLabel) {
      const items: BreadcrumbItem[] = [{ label: 'Início', href: '/' }];
      if (segments.length === 1) {
        items.push({ label: genderLabel });
      } else if (segments.length === 2) {
        items.push({ label: genderLabel, href: `/${segments[0]}` });
        items.push({ label: dynamicData?.categoryName || segments[1] });
      } else if (segments.length === 3) {
        items.push({ label: genderLabel, href: `/${segments[0]}` });
        items.push({ label: dynamicData?.categoryName || segments[1], href: `/${segments[0]}/${segments[1]}` });
        items.push({ label: dynamicData?.subcategoryName || segments[2] });
      } else if (segments.length === 4) {
        items.push({ label: genderLabel, href: `/${segments[0]}` });
        items.push({ label: dynamicData?.categoryName || segments[1], href: `/${segments[0]}/${segments[1]}` });
        items.push({ label: dynamicData?.subcategoryName || segments[2], href: `/${segments[0]}/${segments[1]}/${segments[2]}` });
        items.push({ label: dynamicData?.productName || segments[3] });
      }
      return { items, isPublic: true };
    }

    // Account: /minha-conta/*
    if (segments[0] === 'minha-conta') {
      const items: BreadcrumbItem[] = [{ label: 'Minha Conta', href: '/minha-conta' }];
      if (segments.length >= 2) {
        const label = ACCOUNT_LABELS[segments[1]] || segments[1];
        if (segments.length === 2) {
          items.push({ label });
        } else {
          items.push({ label, href: `/minha-conta/${segments[1]}` });
          // For sub-pages like /minha-conta/pedidos/:id
          items.push({ label: segments.slice(2).join('/') });
        }
      }
      return { items, isPublic: false };
    }

    // Seller: /vendedor/*
    if (segments[0] === 'vendedor') {
      const items: BreadcrumbItem[] = [{ label: 'Vendedor', href: '/vendedor' }];
      if (segments.length >= 2) {
        const label = SELLER_LABELS[segments[1]] || segments[1];
        if (segments.length === 2) {
          items.push({ label });
        } else {
          items.push({ label, href: `/vendedor/${segments[1]}` });
          items.push({ label: segments.slice(2).join('/') });
        }
      }
      return { items, isPublic: false };
    }

    return { items: [], isPublic: false };
  }, [pathname, dynamicData]);
}
