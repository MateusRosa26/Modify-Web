import { useState, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  LabelList,
} from 'recharts';
import { FiTrendingUp, FiTrendingDown, FiMinus, FiSearch, FiLayers } from 'react-icons/fi';
import { formatCurrency } from '@utils/formatters';
import type { DashboardProducts } from '@hooks/dashboard/use-dashboard-products';
import styles from './ProductPerformanceTable.module.css';

interface ProductPerformanceTableProps {
  data: DashboardProducts;
}

const PAGE_SIZE = 5;

function TrendIcon({ trend }: { trend: 'up' | 'stable' | 'down' }) {
  if (trend === 'up') return <FiTrendingUp size={14} color="#16a34a" aria-hidden="true" />;
  if (trend === 'down') return <FiTrendingDown size={14} color="#b45309" aria-hidden="true" />;
  return <FiMinus size={14} color="#a3a3a3" aria-hidden="true" />;
}

export function ProductPerformanceTable({ data }: ProductPerformanceTableProps) {
  const searchTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryMetric, setCategoryMetric] = useState<'revenue' | 'sales' | 'views'>('revenue');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sortBy, setSortBy] = useState<'revenue' | 'sales' | 'views' | 'conversionRate'>('revenue');
  const [page, setPage] = useState(0);

  const categories = useMemo(() => {
    const cats = new Set(data.products.map((p) => p.categoryName).filter(Boolean));
    return Array.from(cats) as string[];
  }, [data.products]);

  const filtered = useMemo(() => {
    let items = data.products;
    if (search) {
      const q = search.toLowerCase();
      items = items.filter((p) => p.name.toLowerCase().includes(q));
    }
    if (categoryFilter) {
      items = items.filter((p) => p.categoryName === categoryFilter);
    }
    items = [...items].sort((a, b) => b[sortBy] - a[sortBy]);
    return items;
  }, [data.products, search, categoryFilter, sortBy]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      setSearch(value);
      setPage(0);
    }, 300);
  };

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div>
      {/* Filters */}
      <div className={styles.filters}>
        <select
          className={styles.select}
          value={categoryFilter}
          onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
        >
          <option value="">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <div className={styles.searchWrapper}>
          <FiSearch size={14} className={styles.searchIcon} />
          <input
            className={styles.searchInput}
            placeholder="Buscar produto..."
            value={searchInput}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
        </div>
        <select
          className={styles.select}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'revenue' | 'sales' | 'views' | 'conversionRate')}
        >
          <option value="revenue">Mais receita</option>
          <option value="sales">Mais vendidos</option>
          <option value="views">Mais vistos</option>
          <option value="conversionRate">Maior conversão</option>
        </select>
      </div>

      {/* Table */}
      <div className={styles.tableWrapper}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Produto</th>
              <th scope="col">Views</th>
              <th scope="col">Carrinho</th>
              <th scope="col">Vendas</th>
              <th scope="col">Receita</th>
              <th scope="col">Conversão</th>
              <th scope="col">Tend.</th>
            </tr>
          </thead>
          <tbody>
            {paged.map((p, i) => {
              const rank = page * PAGE_SIZE + i + 1;
              const convClass = p.conversionRate >= 3 ? styles.convGood : p.conversionRate > 0 && p.conversionRate < 1 ? styles.convBad : '';
              return (
                <tr key={p.id}>
                  <td className={rank <= 2 ? styles.rankTop : styles.rank}>{rank}</td>
                  <td>
                    <div className={styles.productCell}>
                      {p.imageUrl ? (
                        <img src={p.imageUrl} alt="" className={styles.thumb} />
                      ) : (
                        <div className={styles.thumbFallback}><FiLayers size={20} /></div>
                      )}
                      <span className={styles.productName}>{p.name}</span>
                    </div>
                  </td>
                  <td>{p.views.toLocaleString('pt-BR')}</td>
                  <td>{p.cartAdds.toLocaleString('pt-BR')}</td>
                  <td>{p.sales.toLocaleString('pt-BR')}</td>
                  <td>{formatCurrency(p.revenue)}</td>
                  <td className={convClass}>{p.conversionRate.toFixed(1).replace('.', ',')}%</td>
                  <td><TrendIcon trend={p.trend} /></td>
                </tr>
              );
            })}
            {paged.length === 0 && (
              <tr><td colSpan={8} className={styles.emptyRow}>Nenhum produto encontrado</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className={styles.pagination}>
          <button
            className={styles.pageBtn}
            onClick={() => setPage(Math.max(0, page - 1))}
            disabled={page === 0}
            type="button"
          >
            ← Anterior
          </button>
          {Array.from({ length: totalPages }, (_, i) => (
            <button
              key={i}
              className={`${styles.pageBtn} ${page === i ? styles.pageBtnActive : ''}`}
              onClick={() => setPage(i)}
              type="button"
            >
              {i + 1}
            </button>
          ))}
          <button
            className={styles.pageBtn}
            onClick={() => setPage(Math.min(totalPages - 1, page + 1))}
            disabled={page === totalPages - 1}
            type="button"
          >
            Próximo →
          </button>
        </div>
      )}

      {/* Pie Charts + Size Analysis */}
      {(data.categoryData.length > 0 || data.colorData.length > 0) && (
        <div className={styles.twoCol}>
          {/* Category Pie */}
          {data.categoryData.length > 0 && (() => {
            const categoryTitles = { revenue: 'Receita por Categoria', sales: 'Vendas por Categoria', views: 'Views por Categoria' };
            const categoryPieData = categoryMetric === 'sales' ? data.categorySalesData
              : categoryMetric === 'views' ? data.categoryViewsData
              : data.categoryData;
            return (
            <div className={styles.chartCard}>
              <div className={styles.chartHeader}>
                <h3 className={styles.chartTitle}>{categoryTitles[categoryMetric]}</h3>
                <div className={styles.metricToggle}>
                  {([['revenue', 'Receita'], ['sales', 'Vendas'], ['views', 'Views']] as const).map(([key, label]) => (
                    <button
                      key={key}
                      className={`${styles.toggleBtn} ${categoryMetric === key ? styles.toggleBtnActive : ''}`}
                      onClick={() => setCategoryMetric(key)}
                      type="button"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className={styles.pieLayout}>
                <div className={styles.donutWrapper}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryPieData}
                        cx="50%"
                        cy="50%"
                        innerRadius="28%"
                        outerRadius="48%"
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {categoryPieData.map((entry, i) => (
                          <Cell key={i} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => categoryMetric === 'revenue' ? formatCurrency(Number(v)) : Number(v).toLocaleString('pt-BR')} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className={styles.donutCenter}>
                    <span className={styles.donutNumber}>{categoryPieData.length}</span>
                    <span className={styles.donutLabel}>categorias</span>
                  </div>
                </div>
                <div className={styles.legend}>
                  {categoryPieData.map((entry) => (
                    <div key={entry.name} className={styles.legendItem}>
                      <span className={styles.legendDot} style={{ backgroundColor: entry.color }} />
                      <span>{entry.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            );
          })()}

          {/* Color Pie */}
          {data.colorData.length > 0 && (
            <div className={styles.chartCard}>
              <h3 className={styles.chartTitle}>Vendas por Cor</h3>
              <div className={styles.pieLayout}>
                <div className={styles.donutWrapper}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.colorData}
                        cx="50%"
                        cy="50%"
                        innerRadius="28%"
                        outerRadius="48%"
                        paddingAngle={2}
                        dataKey="value"
                      >
                        {data.colorData.map((entry, i) => (
                          <Cell key={i} fill={entry.hex} stroke="#e5e7eb" strokeWidth={1} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className={styles.donutCenter}>
                    <span className={styles.donutNumber}>{data.colorData.length}</span>
                    <span className={styles.donutLabel}>cores</span>
                  </div>
                </div>
                <div className={styles.legend}>
                  {data.colorData.map((entry) => (
                    <div key={entry.name} className={styles.legendItem}>
                      <span className={styles.legendDot} style={{ backgroundColor: entry.hex }} />
                      <span>{entry.name} — {entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Size Bar Chart */}
          {data.sizeData.length > 0 && (
            <div className={styles.chartCard}>
              <h3 className={styles.chartTitle}>Vendas por Tamanho</h3>
              <ResponsiveContainer width="100%" height={Math.max(140, data.sizeData.length * 28)}>
                <BarChart data={data.sizeData} layout="vertical">
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="size"
                    width={30}
                    tick={{ fontSize: 12, fill: '#525252' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Bar dataKey="count" fill="#e6a57e" radius={[0, 4, 4, 0]} barSize={18}>
                    <LabelList
                      dataKey="count"
                      position="right"
                      style={{ fontSize: 12, fill: '#737373' }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
