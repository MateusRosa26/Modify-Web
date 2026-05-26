import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ROUTES } from '@constants/routes';

const legalLinkStyle: React.CSSProperties = {
  color: '#b0b0b0',
  textDecoration: 'none',
  fontSize: '15px',
  lineHeight: '1.6',
  transition: 'color 0.3s ease',
};

const onLegalLinkEnter = (e: React.MouseEvent<HTMLAnchorElement>) => {
  e.currentTarget.style.color = '#ffffff';
};

const onLegalLinkLeave = (e: React.MouseEvent<HTMLAnchorElement>) => {
  e.currentTarget.style.color = '#b0b0b0';
};

export const Footer: React.FC = () => {
  const location = useLocation();
  return (
    <footer className="footer" role="contentinfo">
      <div className="container">
        <div className="footer-content">
          <div className="footer-brand">
            <h4>Modify</h4>
            <p>Moda única com transparência</p>
            <div className="footer-social-links" role="navigation" aria-label="Links de redes sociais">
              <a href="https://www.instagram.com/modifybr/?hl=en" target="_blank" rel="noopener noreferrer" aria-label="Siga-nos no Instagram">
                Instagram
              </a>
              <a href="https://www.tiktok.com/@modifybr" target="_blank" rel="noopener noreferrer" aria-label="Siga-nos no TikTok">
                TikTok
              </a>
              <a href="https://www.youtube.com/@modifybr" target="_blank" rel="noopener noreferrer" aria-label="Siga-nos no YouTube">
                YouTube
              </a>
            </div>
          </div>

          <nav className="footer-links-group" role="navigation" aria-label="Links do rodapé">
            <div className="footer-column">
              <h5>Empresa</h5>
              <a href={ROUTES.ABOUT} aria-label="Sobre a Modify">Sobre Nós</a>
              <Link to={ROUTES.BLOG} aria-label="Blog da Modify">Blog</Link>
              <a href={ROUTES.SELL} aria-label="Trabalhe conosco na Modify - Criar conta de vendedor">Trabalhe Conosco</a>
            </div>

            <div className="footer-column">
              <h5>Suporte</h5>
              <Link to={ROUTES.FAQ} aria-label="Perguntas frequentes">FAQ</Link>
              <Link to={ROUTES.CONTACT} aria-label="Entre em contato conosco">Contato</Link>
            </div>

            <div className="footer-column">
              <h5>Legal</h5>
              <Link
                to={ROUTES.USER_TERMS}
                state={{ backgroundLocation: location }}
                aria-label="Termo de uso para usuários"
                style={legalLinkStyle}
                onMouseEnter={onLegalLinkEnter}
                onMouseLeave={onLegalLinkLeave}
              >
                Termo de Uso - Usuário
              </Link>
              <Link
                to={ROUTES.SELLER_TERMS}
                state={{ backgroundLocation: location }}
                aria-label="Termo de uso para vendedores"
                style={legalLinkStyle}
                onMouseEnter={onLegalLinkEnter}
                onMouseLeave={onLegalLinkLeave}
              >
                Termo de Uso - Vendedor
              </Link>
              <Link
                to={ROUTES.PRIVACY_POLICY}
                state={{ backgroundLocation: location }}
                aria-label="Política de privacidade"
                style={legalLinkStyle}
                onMouseEnter={onLegalLinkEnter}
                onMouseLeave={onLegalLinkLeave}
              >
                Política de Privacidade
              </Link>
              <Link to={ROUTES.EXCHANGE_POLICY} aria-label="Política de trocas e devoluções">Política de Trocas</Link>
            </div>

            <div className="footer-column">
              <h5>Fale Conosco</h5>
              <div style={{ color: '#b0b0b0', fontSize: '15px', lineHeight: '1.6' }}>
                <div style={{ marginBottom: '8px' }}>
                  <span>Email:</span>
                  <br />
                  <a href="mailto:contato@modifybr.com" style={{ color: '#e6a57e', textDecoration: 'none', display: 'inline-block', whiteSpace: 'nowrap' }}>contato@modifybr.com</a>
                </div>
                <div>
                  <span>Whatsapp:</span>
                  <br />
                  <a href="https://wa.me/5521936182394" target="_blank" rel="noopener noreferrer" style={{ color: '#e6a57e', textDecoration: 'none', display: 'inline-block', whiteSpace: 'nowrap' }}>(21) 93618-2394</a>
                </div>
              </div>
            </div>

            {/* Coluna Explorar: movida para o final do nav e oculta (mantida no DOM para acessibilidade/SEO se necessário) */}
            <div className="footer-column footer-column--hidden" aria-hidden="true">
              <h5>Explorar</h5>
              <a href="/moda-feminina" aria-label="Explorar produtos">Produtos</a>
              <a href="/lojas" aria-label="Explorar lojas e marcas">Lojas</a>
              <a href="/" aria-label="Voltar ao marketplace">Marketplace</a>
            </div>
          </nav>
        </div>

        <div className="footer-bottom">
          <div className="footer-bottom-content">
            <div className="footer-copyright">
              <p>© 2026 Modify. Todos os direitos reservados.</p>
              <p>CNPJ: 62.671.289/0001-28</p>
              <p>Av. Paulista, 1636 - Conj. 4, Pav. 15 - Bela Vista - São Paulo/SP - CEP: 01.310-200</p>
              <p>Feito com ♥ para quem valoriza moda autoral</p>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
