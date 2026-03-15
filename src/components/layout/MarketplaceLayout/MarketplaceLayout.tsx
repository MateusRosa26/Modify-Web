import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from '@components/layout/Header/Header';
import { Footer } from '@components/layout/Footer';
import { MarketplaceNavigation } from '@components/marketplace/MarketplaceNavigation';
import './MarketplaceLayout.css';

export const MarketplaceLayout: React.FC = () => {
  return (
    <>
      <div className="marketplace-header-wrapper">
        <Header centerSlot={<MarketplaceNavigation />} />
      </div>
      <Outlet />
      <Footer />
    </>
  );
};
