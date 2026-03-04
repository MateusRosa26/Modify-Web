import React from 'react';
import { StructuredData, createOrganizationSchema, createWebSiteSchema } from '@components/seo';
import { BASE_URL } from '@config/seo';

/**
 * Componente para adicionar schemas globais em todas as páginas
 * Organization + WebSite com SearchAction para Sitelinks Search Box
 * 
 * Adicionar no layout principal ou em App.tsx
 */
export const GlobalSchemas: React.FC = () => {
  const organizationSchema = {
    ...createOrganizationSchema(
      'Modify',
      BASE_URL,
      `${BASE_URL}/og-image.jpg`,
      ['https://www.instagram.com/modifybr']
    ),
    description: 'Marketplace de moda independente brasileira que conecta consumidores a marcas autorais com transparência total de materiais, guias de medidas por marca e sistema de qualidade verificado (Básico, Qualidade, Premium, Alta Qualidade e Luxo).',
    slogan: 'Moda independente com transparência total',
    foundingDate: '2024',
    areaServed: {
      '@type': 'Country',
      name: 'Brasil',
    },
    knowsAbout: [
      'moda independente brasileira',
      'marcas autorais de moda',
      'transparência em materiais têxteis',
      'guias de medidas para roupas',
      'qualidade de tecidos (poliamida, elastano, algodão, poliéster)',
      'moda sustentável',
      'marketplace de moda',
    ],
  };
  
  const websiteSchema = createWebSiteSchema(
    'Modify',
    BASE_URL,
    'Marketplace de moda independente brasileira. Compre e venda roupas de marcas autorais com transparência total.',
    `${BASE_URL}/?search={search_term_string}`
  );

  return <StructuredData data={[organizationSchema, websiteSchema]} />;
};
