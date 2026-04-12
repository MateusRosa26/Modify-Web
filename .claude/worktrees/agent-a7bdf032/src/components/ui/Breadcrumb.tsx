import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { FiChevronRight } from 'react-icons/fi';

export interface BreadcrumbItem {
  label: string;
  href?: string; // undefined = current page (last item)
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
  jsonLd?: boolean; // true = generate JSON-LD structured data
}

const BASE_URL = import.meta.env.VITE_APP_URL || 'https://www.modifybr.com.br';

export function Breadcrumb({ items, jsonLd = false }: BreadcrumbProps) {
  if (items.length === 0) return null;

  const jsonLdData = jsonLd
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: item.label,
          ...(item.href ? { item: `${BASE_URL}${item.href}` } : {}),
        })),
      }
    : null;

  return (
    <>
      {jsonLd && jsonLdData && (
        <Helmet>
          <script type="application/ld+json">{JSON.stringify(jsonLdData)}</script>
        </Helmet>
      )}
      <nav aria-label="Breadcrumb" style={{ padding: '1.25rem 0 1rem' }}>
        <ol style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.25rem',
          margin: 0,
          padding: 0,
          listStyle: 'none',
          fontFamily: 'Inter, sans-serif',
          fontSize: '0.75rem',
          letterSpacing: '0.02em',
        }}>
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={index} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.25rem',
              }}>
                {index > 0 && (
                  <FiChevronRight
                    size={12}
                    style={{ color: '#D4D4D4', flexShrink: 0 }}
                    aria-hidden="true"
                  />
                )}
                {isLast || !item.href ? (
                  <span
                    aria-current={isLast ? 'page' : undefined}
                    style={{
                      color: '#737373',
                      fontWeight: 400,
                    }}
                  >
                    {item.label}
                  </span>
                ) : (
                  <Link
                    to={item.href}
                    style={{
                      color: '#A3A3A3',
                      textDecoration: 'none',
                      fontWeight: 400,
                      transition: 'color 0.2s ease',
                    }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = '#737373')}
                    onMouseLeave={(e) => (e.currentTarget.style.color = '#A3A3A3')}
                  >
                    {item.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
