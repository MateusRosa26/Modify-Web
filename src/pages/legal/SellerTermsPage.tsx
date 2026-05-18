import React from 'react';
import { ROUTES } from '@constants/routes';
import { LegalMarkdownPage } from './LegalMarkdownPage';

export const SellerTermsPage: React.FC = () => (
  <LegalMarkdownPage
    title="Termos de Uso do Vendedor"
    description="Termos e condições para vendedores que comercializam na plataforma Modify."
    canonicalPath={ROUTES.SELLER_TERMS}
    markdownUrl="/termosDeUsoVendedor.md"
  />
);
