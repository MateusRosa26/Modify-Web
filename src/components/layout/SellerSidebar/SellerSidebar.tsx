import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAnalyticsAccess } from '@hooks/analytics/use-analytics-access';
import { supabase } from '@lib/supabase';
import modifyLogo from '@assets/Logos/LOGO_MODIFAY_FINAL.png';
import {
  FiHome,
  FiShoppingCart,
  FiUser,
  FiBarChart2,
  FiMessageCircle,
  FiStar,
  FiSettings,
  FiLogOut,
  FiGrid,
  FiCreditCard,
  FiBox,
  FiBook,
  FiLayers,
  FiTag
} from 'react-icons/fi';
import { RiShirtLine } from 'react-icons/ri';
import './SellerSidebar.css';

interface SellerSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const SellerSidebar: React.FC<SellerSidebarProps> = ({ isOpen = false, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { canAccessAnalyticsPro } = useAnalyticsAccess();

  const handleLogout = async () => {
    if (!window.confirm('Tem certeza que deseja sair da sua conta?')) {
      return;
    }

    try {
      // Verificar se há sessão válida
      const { data: { session } } = await supabase.auth.getSession();
      
      // Se houver sessão, tentar logout no servidor
      if (session) {
        await supabase.auth.signOut({ scope: 'global' }).catch(() => {
          // Ignorar erros 403 (sessão já invalidada)
        });
      }
      
      // Sempre fazer logout local
      await supabase.auth.signOut({ scope: 'local' });
      
      // Limpar dados locais
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.includes('supabase') || key.includes('sb-')) {
          localStorage.removeItem(key);
        }
      });
      sessionStorage.clear();
      
      navigate('/');
      setTimeout(() => window.location.reload(), 100);
    } catch (error: any) {
      console.error('Erro ao fazer logout:', error);
      // Mesmo com erro, limpar e redirecionar
      try {
        localStorage.clear();
        sessionStorage.clear();
        navigate('/');
        setTimeout(() => window.location.reload(), 100);
      } catch {
        alert('Erro ao fazer logout. Por favor, limpe os cookies do navegador manualmente.');
      }
    }
  };

  const menuSections = [
    {
      title: 'Visão geral',
      items: [
        {
          id: 'dashboard',
          label: 'Dashboard',
          icon: <FiHome size={20} />,
          path: '/area-do-vendedor'
        },
        {
          id: 'analytics',
          label: 'Insights',
          icon: <FiBarChart2 size={20} />,
          path: '/seller/analytics-pro',
          requiresAnalytics: true
        }
      ]
    },
    {
      title: 'Vendas',
      items: [
        {
          id: 'orders',
          label: 'Pedidos',
          icon: <FiShoppingCart size={20} />,
          path: '/seller/orders'
        },
        {
          id: 'reviews',
          label: 'Avaliações',
          icon: <FiStar size={20} />,
          path: '/seller/reviews'
        },
        {
          id: 'coupons',
          label: 'Cupons',
          icon: <FiTag size={20} />,
          path: '/seller/cupons'
        }
      ]
    },
    {
      title: 'Minha loja',
      items: [
        {
          id: 'products',
          label: 'Produtos',
          icon: <RiShirtLine size={20} />,
          path: '/seller/products'
        },
        {
          id: 'inventory',
          label: 'Estoque',
          icon: <FiBox size={20} />,
          path: '/seller/inventory'
        },
        {
          id: 'store-sections',
          label: 'SEÇÕES',
          icon: <FiGrid size={20} />,
          path: '/seller/store-sections'
        },
        {
          id: 'size-tables',
          label: 'Tabelas de Tamanho',
          icon: <FiLayers size={20} />,
          path: '/seller/size-tables'
        },
        {
          id: 'store-settings',
          label: 'Minha Loja',
          icon: <FiSettings size={20} />,
          path: '/seller/store-settings'
        }
      ]
    },
    {
      title: 'Suporte',
      items: [
        {
          id: 'personal-data',
          label: 'Meus dados',
          icon: <FiUser size={20} />,
          path: '/seller/personal-data'
        },
        {
          id: 'pricing',
          label: 'Planos',
          icon: <FiCreditCard size={20} />,
          path: '/pricing'
        },
        {
          id: 'guide',
          label: 'Guia',
          icon: <FiBook size={20} />,
          path: '/seller/guide'
        },
        {
          id: 'support',
          label: 'Suporte',
          icon: <FiMessageCircle size={20} />,
          path: '/seller/support'
        }
      ]
    }
  ];

  const isActiveRoute = (path: string) => {
    return location.pathname === path;
  };

  const handleNavClick = (path: string) => {
    navigate(path);
    if (onClose) {
      onClose();
    }
  };

  return (
    <aside className={`seller-sidebar ${isOpen ? 'open' : ''}`}>
      <div className="sidebar-header">
        <button 
          className="sidebar-logo"
          onClick={() => {
            navigate('/');
            if (onClose) {
              onClose();
            }
          }}
          title="Voltar ao Site"
        >
          <img 
            src={modifyLogo} 
            alt="MODIFY" 
            className="logo-image"
            onError={(e) => {
              // Fallback para texto se a imagem não carregar
              const target = e.target as HTMLImageElement;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent && !parent.querySelector('.logo-text')) {
                const fallback = document.createElement('span');
                fallback.className = 'logo-text';
                fallback.textContent = 'MODIFY';
                parent.appendChild(fallback);
              }
            }}
          />
        </button>
      </div>

      <nav className="sidebar-nav">
        {menuSections.map((section) => (
          <div key={section.title} className="nav-section">
            <h3 className="nav-section-title">{section.title}</h3>
            <div className="nav-items">
              {section.items.map((item) => {
                // Ocultar Analytics se não tiver acesso
                if (item.requiresAnalytics && !canAccessAnalyticsPro) {
                  return null;
                }

                const isActive = isActiveRoute(item.path);

                return (
                  <button
                    key={item.id}
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleNavClick(item.path)}
                  >
                  <span className="nav-item-icon">{item.icon}</span>
                  <span className="nav-item-label">{item.label}</span>
                  {'badge' in item && item.badge && typeof item.badge === 'string' ? (
                    <span className="nav-item-badge">{item.badge}</span>
                  ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <button className="btn-logout-sidebar" onClick={handleLogout}>
          <FiLogOut size={20} />
          <span>Sair</span>
        </button>
      </div>
    </aside>
  );
};


