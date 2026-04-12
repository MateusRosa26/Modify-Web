import React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { ROUTES } from '@constants/routes';

const PAGE_TITLE = 'Política de Trocas e Devoluções';
const PAGE_DESCRIPTION = 'Conheça a política de trocas e devoluções da Modify. Saiba como solicitar troca, devolução e reembolso de produtos.';

export const ExchangePolicyPage: React.FC = () => {
  return (
    <>
      <Helmet>
        <title>{PAGE_TITLE} | Modify</title>
        <meta name="description" content={PAGE_DESCRIPTION} />
      </Helmet>
      <div style={{
        maxWidth: '800px',
        margin: '0 auto',
        padding: '2rem 1.5rem 4rem',
        color: '#1a1a1a',
        lineHeight: '1.8',
        fontFamily: 'Inter, sans-serif',
      }}>
        <h1 style={{ fontSize: '2rem', fontWeight: 700, marginBottom: '0.5rem', color: '#1a1a1a' }}>
          {PAGE_TITLE}
        </h1>
        <p style={{ color: '#6b7280', fontSize: '0.875rem', marginBottom: '2rem' }}>
          Última atualização: 20 de março de 2026
        </p>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>1. Direito de Arrependimento</h2>
          <p>
            De acordo com o <strong>Art. 49 do Código de Defesa do Consumidor (CDC)</strong>, você tem o direito de
            desistir da compra em até <strong>7 (sete) dias corridos</strong> a partir do recebimento do produto, sem
            necessidade de justificativa. Nesse caso, o reembolso será integral, incluindo o valor do frete.
          </p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>2. Trocas por Defeito ou Produto em Desacordo</h2>
          <p>
            Se o produto recebido apresentar <strong>defeito de fabricação</strong> ou estiver{' '}
            <strong>em desacordo com o pedido</strong> (cor, tamanho, modelo diferente do anunciado), você pode
            solicitar a troca ou devolução em até <strong>30 (trinta) dias corridos</strong> após o recebimento,
            conforme o Art. 26 do CDC.
          </p>
          <p>Nestes casos, os custos de envio da devolução são por conta do vendedor.</p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>3. Como Solicitar uma Troca ou Devolução</h2>
          <ol style={{ paddingLeft: '1.5rem' }}>
            <li style={{ marginBottom: '0.75rem' }}>
              Acesse a seção <strong>"Meus Pedidos"</strong> na sua conta Modify.
            </li>
            <li style={{ marginBottom: '0.75rem' }}>
              Selecione o pedido correspondente e clique em <strong>"Solicitar Troca/Devolução"</strong>.
            </li>
            <li style={{ marginBottom: '0.75rem' }}>
              Descreva o motivo da solicitação e, se aplicável, envie fotos do produto.
            </li>
            <li style={{ marginBottom: '0.75rem' }}>
              O vendedor analisará sua solicitação em até <strong>3 dias úteis</strong> e responderá com as instruções
              de envio.
            </li>
            <li style={{ marginBottom: '0.75rem' }}>
              Após o envio do produto de volta, o vendedor terá até <strong>7 dias úteis</strong> após o recebimento
              para processar a troca ou o reembolso.
            </li>
          </ol>
          <p>
            Você também pode entrar em contato pelo nosso{' '}
            <a
              href="https://wa.me/5521936182394"
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: '#e6a57e', textDecoration: 'underline' }}
            >
              WhatsApp
            </a>{' '}
            ou pelo e-mail{' '}
            <a href="mailto:contato@modifybr.com" style={{ color: '#e6a57e', textDecoration: 'underline' }}>
              contato@modifybr.com
            </a>.
          </p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>4. Condições para Troca e Devolução</h2>
          <p>Para que a troca ou devolução seja aceita, o produto deve:</p>
          <ul style={{ paddingLeft: '1.5rem' }}>
            <li style={{ marginBottom: '0.5rem' }}>Estar sem sinais de uso (sem manchas, odores, lavagem ou alterações).</li>
            <li style={{ marginBottom: '0.5rem' }}>Estar com a etiqueta original, quando aplicável.</li>
            <li style={{ marginBottom: '0.5rem' }}>Ser devolvido na embalagem original ou em embalagem adequada para transporte.</li>
            <li style={{ marginBottom: '0.5rem' }}>Estar acompanhado de todos os acessórios e brindes recebidos, se houver.</li>
          </ul>
          <p style={{ marginTop: '0.75rem' }}>
            <strong>Importante:</strong> Produtos de vestuário íntimo (lingeries, meias, biquínis sem forro protetor) não
            são elegíveis para troca por questões de higiene, exceto em caso de defeito.
          </p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>5. Reembolso</h2>
          <p>O reembolso será processado da seguinte forma:</p>
          <ul style={{ paddingLeft: '1.5rem' }}>
            <li style={{ marginBottom: '0.5rem' }}>
              <strong>Cartão de crédito:</strong> o estorno será realizado na fatura seguinte ou em até 2 faturas,
              dependendo da operadora do cartão.
            </li>
            <li style={{ marginBottom: '0.5rem' }}>
              <strong>Pix ou boleto:</strong> o reembolso será feito via Pix para a conta informada pelo cliente em até
              7 dias úteis após a aprovação da devolução.
            </li>
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>6. Produtos Personalizados</h2>
          <p>
            Produtos feitos sob encomenda ou personalizados <strong>não são elegíveis</strong> para troca ou devolução
            por arrependimento, conforme o Art. 49, parágrafo único do CDC. Exceção: produtos com defeito de fabricação.
          </p>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>7. Custos de Frete na Devolução</h2>
          <ul style={{ paddingLeft: '1.5rem' }}>
            <li style={{ marginBottom: '0.5rem' }}>
              <strong>Arrependimento:</strong> o custo do frete de devolução é por conta do consumidor, exceto se o
              vendedor oferecer frete de devolução gratuito.
            </li>
            <li style={{ marginBottom: '0.5rem' }}>
              <strong>Defeito ou produto em desacordo:</strong> o custo do frete de devolução é por conta do vendedor.
            </li>
          </ul>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>8. Prazos Resumidos</h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{
              width: '100%',
              borderCollapse: 'collapse',
              marginTop: '0.75rem',
              fontSize: '0.9rem',
            }}>
              <thead>
                <tr style={{ backgroundColor: '#f9fafb' }}>
                  <th style={thStyle}>Situação</th>
                  <th style={thStyle}>Prazo</th>
                  <th style={thStyle}>Frete de Devolução</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={tdStyle}>Arrependimento (Art. 49 CDC)</td>
                  <td style={tdStyle}>7 dias corridos</td>
                  <td style={tdStyle}>Consumidor</td>
                </tr>
                <tr style={{ backgroundColor: '#f9fafb' }}>
                  <td style={tdStyle}>Defeito de fabricação</td>
                  <td style={tdStyle}>30 dias corridos</td>
                  <td style={tdStyle}>Vendedor</td>
                </tr>
                <tr>
                  <td style={tdStyle}>Produto em desacordo</td>
                  <td style={tdStyle}>30 dias corridos</td>
                  <td style={tdStyle}>Vendedor</td>
                </tr>
                <tr style={{ backgroundColor: '#f9fafb' }}>
                  <td style={tdStyle}>Processamento do reembolso</td>
                  <td style={tdStyle}>Até 7 dias úteis</td>
                  <td style={tdStyle}>-</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section style={{ marginBottom: '2rem' }}>
          <h2 style={sectionTitle}>9. Dúvidas?</h2>
          <p>
            Caso tenha qualquer dúvida sobre trocas e devoluções, consulte nossa{' '}
            <Link to={ROUTES.FAQ} style={{ color: '#e6a57e', textDecoration: 'underline' }}>
              Central de Ajuda (FAQ)
            </Link>{' '}
            ou entre em contato conosco pelos canais acima.
          </p>
        </section>
      </div>
    </>
  );
};

const sectionTitle: React.CSSProperties = {
  fontSize: '1.25rem',
  fontWeight: 600,
  marginBottom: '0.75rem',
  color: '#1a1a1a',
};

const thStyle: React.CSSProperties = {
  border: '1px solid #e5e7eb',
  padding: '0.75rem 1rem',
  textAlign: 'left',
  fontWeight: 600,
};

const tdStyle: React.CSSProperties = {
  border: '1px solid #e5e7eb',
  padding: '0.75rem 1rem',
  textAlign: 'left',
};
