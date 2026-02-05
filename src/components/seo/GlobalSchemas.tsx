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
  const organizationSchema = createOrganizationSchema(
    'Modify',
    BASE_URL,
    `${BASE_URL}/og-image.jpg`,
    // Descomentar e adicionar quando tiverem redes sociais:
    // [
    //   'https://instagram.com/modify',
    //   'https://facebook.com/modify',
    //   'https://twitter.com/modify'
    // ]
  );
  
  const websiteSchema = createWebSiteSchema(
    'Modify',
    BASE_URL,
    'Marketplace de moda independente brasileira. Compre e venda roupas de marcas autorais com transparência total.',
    `${BASE_URL}/?search={search_term_string}` // URL para Google Sitelinks Search Box
  );

  return <StructuredData data={[organizationSchema, websiteSchema]} />;
};
