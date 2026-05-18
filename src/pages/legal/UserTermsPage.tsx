import React from 'react';
import { ROUTES } from '@constants/routes';
import { LegalMarkdownPage } from './LegalMarkdownPage';

export const UserTermsPage: React.FC = () => (
  <LegalMarkdownPage
    title="Termos de Uso do Consumidor"
    description="Termos e condições de uso da plataforma Modify para consumidores."
    canonicalPath={ROUTES.USER_TERMS}
    markdownUrl="/termosDeUsoUsuario.md"
  />
);
