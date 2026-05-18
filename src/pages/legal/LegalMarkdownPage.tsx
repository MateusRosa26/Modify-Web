import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { markdownToHtml } from '@utils/blog/markdown-to-html';
import { BASE_URL } from '@config/seo';
import s from './LegalMarkdownPage.module.css';

interface LegalMarkdownPageProps {
  title: string;
  description: string;
  canonicalPath: string;
  markdownUrl: string;
}

export const LegalMarkdownPage: React.FC<LegalMarkdownPageProps> = ({
  title,
  description,
  canonicalPath,
  markdownUrl,
}) => {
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

      <main className={s.page}>
        <header className={s.header}>
          <h1 className={s.title}>{title}</h1>
        </header>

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
      </main>
    </>
  );
};
