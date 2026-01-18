import React from 'react';
import { Header } from '../Header/Header';
import { Footer } from '../Footer';
import './UserLayout.css';

interface UserLayoutProps {
  children: React.ReactNode;
}

export const UserLayout: React.FC<UserLayoutProps> = ({ children }) => {
  return (
    <div className="user-layout">
      <Header />
      <main className="user-layout-content">
        {children}
      </main>
      <Footer />
    </div>
  );
};
