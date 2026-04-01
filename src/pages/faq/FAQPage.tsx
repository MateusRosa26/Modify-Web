import React, { useState, useMemo } from 'react';
import { Helmet } from 'react-helmet-async';
import { FiSearch, FiShoppingBag, FiCreditCard, FiRotateCcw, FiHelpCircle, FiPackage } from 'react-icons/fi';
import { StructuredData, createFAQPageSchema } from '@components/seo';
import { FAQ_DATA } from '@/data/faq-data';
import { FAQSection, type FAQCategory } from '@components/support/FAQSection';
import s from '@pages/user/support/UserSupport.module.css';

const PAGE_TITLE = 'Perguntas Frequentes';
const PAGE_DESCRIPTION = 'Tire suas dúvidas sobre pedidos, pagamentos, devoluções e mais na Modify.';

const DEADLINES_DATA = [
  { action: 'Devolução por arrependimento', deadline: '7 dias após receber' },
  { action: 'Defeito', deadline: '90 dias após receber' },
  { action: 'Postagem da etiqueta reversa', deadline: '7 dias após emissão' },
  { action: 'Reporte de avaria', deadline: '48h (recomendado)' },
  { action: 'Postagem pelo vendedor', deadline: 'até 7 dias corridos' },
];

const ICON_MAP: Record<string, React.ReactNode> = {
  bag: <FiShoppingBag size={24} />,
  card: <FiCreditCard size={24} />,
  return: <FiRotateCcw size={24} />,
  package: <FiPackage size={24} />,
  'help-circle': <FiHelpCircle size={24} />,
};

export const FAQPage: React.FC = () => {
  const [searchQuery, setSearchQuery] = useState('');

  const faqSchema = useMemo(() => {
    const allQuestions = FAQ_DATA.flatMap(cat =>
      cat.questions.map(q => ({ question: q.question, answer: q.answer }))
    );
    return createFAQPageSchema(allQuestions);
  }, []);

  return (
    <>
      <Helmet>
        <title>{PAGE_TITLE} | Modify</title>
        <meta name="description" content={PAGE_DESCRIPTION} />
      </Helmet>
      <StructuredData data={faqSchema} />
      <div className={s['user-support']}>
        <div className={s['user-support-container']}>
          <h1>Central de Ajuda</h1>

          <div className={s['search-section']}>
            <div className={s['search-input-wrapper']}>
              <FiSearch size={20} className={s['search-icon']} />
              <input
                type="text"
                placeholder="Como posso te ajudar hoje?"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={s['search-input']}
              />
            </div>
          </div>

          <FAQSection
            faqData={FAQ_DATA as FAQCategory[]}
            searchQuery={searchQuery}
            showDeadlines={true}
            deadlinesData={DEADLINES_DATA}
            getCategoryIcon={(iconName: string) => ICON_MAP[iconName] ?? <FiHelpCircle size={24} />}
          />
        </div>
      </div>
    </>
  );
};
