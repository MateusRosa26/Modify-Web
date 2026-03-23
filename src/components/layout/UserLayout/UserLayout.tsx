import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Header } from '../Header/Header';
import { Footer } from '../Footer';
import { MarketplaceNavigation } from '@components/marketplace/MarketplaceNavigation';
import s from './UserLayout.module.css';
import ms from '../MarketplaceLayout/MarketplaceLayout.module.css';

interface UserLayoutProps {
  children: React.ReactNode;
}

export const UserLayout: React.FC<UserLayoutProps> = ({ children }) => {
  return (
    <>
      <Helmet>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <div className={s['user-layout']}>
      <div className={ms['marketplace-header-wrapper']}>
        <Header />
        <MarketplaceNavigation />
      </div>
      <main className={s['user-layout-content']}>
        {children}
      </main>
      <Footer />
    </div>
    </>
  );
};
