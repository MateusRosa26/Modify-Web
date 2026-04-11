import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
  FiBox,
  FiBook,
  FiLayers,
  FiLayout,
  FiTag,
  FiTruck,
  FiLink
} from 'react-icons/fi';
import { RiShirtLine } from 'react-icons/ri';
import s from './SellerSidebar.module.css';

interface SellerSidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const SellerSidebar: React.FC<SellerSidebarProps> = ({ isOpen = false, onClose }) => {
  const navigate = useNavigate();
  const location = useLocation();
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
      // Cart cleanup (server-authoritative — local cache must go)
      localStorage.removeItem('modify_cart');
      localStorage.removeItem('modify:shipping-selection');
      sessionStorage.clear();

      navigate('/');
      setTimeout(() => window.location.reload(), 100);
    } catch (error: unknown) {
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
          label: 'Início',
          icon: <FiHome size={20} />,
          path: '/vendedor'
        },
        {
          id: 'analytics',
          label: 'Dashboard',
          icon: <FiBarChart2 size={20} />,
          path: '/vendedor/analises',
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
          path: '/vendedor/pedidos'
        },
        {
          id: 'reviews',
          label: 'Avaliações',
          icon: <FiStar size={20} />,
          path: '/vendedor/avaliacoes'
        },
        {
          id: 'coupons',
          label: 'Cupons',
          icon: <FiTag size={20} />,
          path: '/vendedor/cupons'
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
          path: '/vendedor/produtos'
        },
        {
          id: 'inventory',
          label: 'Estoque',
          icon: <FiBox size={20} />,
          path: '/vendedor/estoque'
        },
        {
          id: 'store-sections',
          label: 'Seções',
          icon: <FiLayout size={20} />,
          path: '/vendedor/secoes-da-loja'
        },
        {
          id: 'size-tables',
          label: 'Tabelas de Tamanho',
          icon: <FiLayers size={20} />,
          path: '/vendedor/tabelas-de-medidas'
        },
        {
          id: 'store-settings',
          label: 'Minha Loja',
          icon: <FiSettings size={20} />,
          path: '/vendedor/configuracoes-da-loja'
        },
        { id: 'shipping-settings', label: 'Configurações de Frete', icon: <FiTruck size={20} />, path: '/vendedor/configuracoes-de-envio' },
        { id: 'integrations', label: 'Integrações', icon: <FiLink size={20} />, path: '/vendedor/integracoes' },
      ]
    },
    {
      title: 'Suporte',
      items: [
        {
          id: 'personal-data',
          label: 'Meus dados',
          icon: <FiUser size={20} />,
          path: '/vendedor/dados-pessoais'
        },
        {
          id: 'guide',
          label: 'Guia',
          icon: <FiBook size={20} />,
          path: '/vendedor/guia'
        },
        {
          id: 'support',
          label: 'Suporte',
          icon: <FiMessageCircle size={20} />,
          path: '/vendedor/suporte'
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
    <aside className={`${s['seller-sidebar']} ${isOpen ? s['open'] : ''}`}>
      <div className={s['sidebar-header']}>
        <button
          className={s['sidebar-logo']}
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
            className={s['logo-image']}
            onError={(e) => {
              // Fallback para texto se a imagem não carregar
              const target = e.target as HTMLImageElement;
              target.style.display = 'none';
              const parent = target.parentElement;
              if (parent && !parent.querySelector('[data-logo-text]')) {
                const fallback = document.createElement('span');
                fallback.className = s['logo-text'];
                fallback.setAttribute('data-logo-text', '');
                fallback.textContent = 'MODIFY';
                parent.appendChild(fallback);
              }
            }}
          />
        </button>
      </div>

      <nav className={s['sidebar-nav']}>
        {menuSections.map((section) => (
          <div key={section.title} className={s['nav-section']}>
            <h3 className={s['nav-section-title']}>{section.title}</h3>
            <div className={s['nav-items']}>
              {section.items.map((item) => {
                const isActive = isActiveRoute(item.path);

                return (
                  <button
                    key={item.id}
                    className={`${s['nav-item']} ${isActive ? s['active'] : ''}`}
                    onClick={() => handleNavClick(item.path)}
                  >
                  <span className={s['nav-item-icon']}>{item.icon}</span>
                  <span className={s['nav-item-label']}>{item.label}</span>
                  {'badge' in item && item.badge && typeof item.badge === 'string' ? (
                    <span className={s['nav-item-badge']}>{item.badge}</span>
                  ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className={s['sidebar-footer']}>
        <button className={s['btn-logout-sidebar']} onClick={handleLogout}>
          <FiLogOut size={20} />
          <span>Sair</span>
        </button>
      </div>
    </aside>
  );
};

