import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Header } from '../Header/Header';
import { Footer } from '../Footer';
import s from './UserLayout.module.css';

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
        <Header />
        <main className={s['user-layout-content']}>
          {children}
        </main>
        <Footer />
      </div>
    </>
  );
};
