import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from '@components/layout/Header/Header';
import { Footer } from '@components/layout/Footer';
import s from './MarketplaceLayout.module.css';

export const MarketplaceLayout: React.FC = () => {
  return (
    <>
      <div className={s['marketplace-header-wrapper']}>
        <Header />
      </div>
      <Outlet />
      <Footer />
    </>
  );
};
