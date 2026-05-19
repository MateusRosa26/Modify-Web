import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { markdownToHtml } from '@utils/blog/markdown-to-html';
import { BASE_URL } from '@config/seo';
import s from './LegalMarkdownModal.module.css';

interface LegalMarkdownModalProps {
  title: string;
  description: string;
  canonicalPath: string;
  markdownUrl: string;
}

export const LegalMarkdownModal: React.FC<LegalMarkdownModalProps> = ({
  title,
  description,
  canonicalPath,
  markdownUrl,
}) => {
  const navigate = useNavigate();
  const [html, setHtml] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetch(markdownUrl)
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.text();
      })
      .then((text) => markdownToHtml(text))
      .then((rendered) => {
        if (!cancelled) setHtml(rendered);
      })
      .catch((err) => {
        console.error(`Erro ao carregar ${markdownUrl}:`, err);
        if (!cancelled) setError('Não foi possível carregar o conteúdo. Tente novamente em instantes.');
      });

    return () => {
      cancelled = true;
    };
  }, [markdownUrl]);

  const close = () => navigate(-1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  const canonicalUrl = `${BASE_URL}${canonicalPath}`;

  return (
    <>
      <Helmet>
        <title>{title} | Modify</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={`${title} | Modify`} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:type" content="article" />
      </Helmet>

      <div
        className={s.overlay}
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) close();
        }}
      >
        <div className={s.modal} onMouseDown={(e) => e.stopPropagation()}>
          <header className={s.header}>
            <h2 id="legal-modal-title" className={s.title}>{title}</h2>
            <button
              type="button"
              className={s.closeBtn}
              onClick={close}
              aria-label="Fechar"
            >
              ×
            </button>
          </header>

          <div className={s.body}>
            {error ? (
              <p className={s.error}>{error}</p>
            ) : html ? (
              <article
                className={s.content}
                dangerouslySetInnerHTML={{ __html: html }}
              />
            ) : (
              <p className={s.loading}>Carregando…</p>
            )}
          </div>

          <footer className={s.footer}>
            <button type="button" className={s.closeFooter} onClick={close}>
              Fechar
            </button>
          </footer>
        </div>
      </div>
    </>
  );
};
