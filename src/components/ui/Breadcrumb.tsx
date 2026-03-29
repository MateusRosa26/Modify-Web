import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';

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
      <nav aria-label="Breadcrumb" className="text-sm text-neutral-500 mb-4">
        <ol className="flex flex-wrap items-center gap-1">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={index} className="flex items-center gap-1">
                {index > 0 && <span className="text-neutral-400">{'>'}</span>}
                {isLast || !item.href ? (
                  <span aria-current={isLast ? 'page' : undefined} className="text-neutral-700">
                    {item.label}
                  </span>
                ) : (
                  <Link to={item.href} className="hover:text-neutral-700 transition-colors">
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
