import React from 'react';
import { ROUTES } from '@constants/routes';
import { LegalMarkdownPage } from './LegalMarkdownPage';

export const PrivacyPolicyPage: React.FC = () => (
  <LegalMarkdownPage
    title="Política de Privacidade"
    description="Saiba como a Modify coleta, usa e protege seus dados pessoais conforme a LGPD."
    canonicalPath={ROUTES.PRIVACY_POLICY}
    markdownUrl="/PoliticadePrivacidade.md"
  />
);
