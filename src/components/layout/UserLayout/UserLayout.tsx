import React from 'react';
import { Header } from '../Header/Header';
import { Footer } from '../Footer';
import { MarketplaceNavigation } from '@components/marketplace/MarketplaceNavigation';
import './UserLayout.css';
import '../MarketplaceLayout/MarketplaceLayout.css';

interface UserLayoutProps {
  children: React.ReactNode;
}

export const UserLayout: React.FC<UserLayoutProps> = ({ children }) => {
  return (
    <div className="user-layout">
      <div className="marketplace-header-wrapper">
        <Header />
        <MarketplaceNavigation />
      </div>
      <main className="user-layout-content">
        {children}
      </main>
      <Footer />
    </div>
  );
};
