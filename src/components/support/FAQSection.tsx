import React, { useState, useEffect, useRef } from 'react';
import { FiChevronDown, FiChevronUp, FiClock } from 'react-icons/fi';
import s from './FAQSection.module.css';

// Interface genérica para FAQ
export interface FAQCategory {
  id: string;
  name: string;
  icon?: string;
  color?: string; // Opcional (usuário tem, vendedor não)
  questions: FAQQuestion[];
}

export interface FAQQuestion {
  id: string;
  question: string;
  answer: string;
}

export interface DeadlineItem {
  action: string;
  deadline: string;
}

interface FAQSectionProps {
  // Dados do FAQ (genérico para ambos)
  faqData: FAQCategory[];
  
  // Busca (controlado pelo componente pai)
  searchQuery?: string;
  
  // Seção de prazos (apenas vendedor)
  showDeadlines?: boolean;
  deadlinesData?: DeadlineItem[];
  
  // Função para renderizar ícones (diferente para cada tipo)
  getCategoryIcon?: (iconName: string) => React.ReactNode;
}

export const FAQSection: React.FC<FAQSectionProps> = ({ 
  faqData, 
  searchQuery = '', 
  showDeadlines = false,
  deadlinesData = [],
  getCategoryIcon
}) => {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());
  const [isDeadlinesExpanded, setIsDeadlinesExpanded] = useState(false);
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const firstMatchRef = useRef<HTMLDivElement | null>(null);

  const toggleCategory = (categoryId: string) => {
    const newExpanded = new Set(expandedCategories);
    if (newExpanded.has(categoryId)) {
      newExpanded.delete(categoryId);
    } else {
      newExpanded.add(categoryId);
    }
    setExpandedCategories(newExpanded);
  };

  const toggleQuestion = (questionId: string) => {
    const newExpanded = new Set(expandedQuestions);
    if (newExpanded.has(questionId)) {
      newExpanded.delete(questionId);
    } else {
      newExpanded.add(questionId);
    }
    setExpandedQuestions(newExpanded);
  };

  // Função para buscar no FAQ - retorna a primeira correspondência encontrada
  const searchInFAQ = (query: string) => {
    if (!query.trim()) {
      return null;
    }

    const lowerQuery = query.toLowerCase().trim();

    // Buscar em "Prazos importantes" primeiro (se habilitado)
    if (showDeadlines && deadlinesData.length > 0) {
      for (const deadline of deadlinesData) {
        if (
          deadline.action.toLowerCase().includes(lowerQuery) ||
          deadline.deadline.toLowerCase().includes(lowerQuery)
        ) {
          return { type: 'deadlines' as const };
        }
      }
    }

    // Buscar nas perguntas primeiro (mais específico)
    for (const category of faqData) {
      for (const question of category.questions) {
        const questionMatch = question.question.toLowerCase().includes(lowerQuery);
        const answerMatch = question.answer.toLowerCase().includes(lowerQuery);

        if (questionMatch || answerMatch) {
          return {
            type: 'question' as const,
            categoryId: category.id,
            questionId: question.id
          };
        }
      }
    }

    // Se não encontrou pergunta, buscar por categoria
    for (const category of faqData) {
      if (category.name.toLowerCase().includes(lowerQuery)) {
        return { type: 'category' as const, categoryId: category.id };
      }
    }

    return null;
  };

  // Debounce do searchQuery com delay de 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Efeito para expandir automaticamente quando houver busca
  useEffect(() => {
    if (!debouncedSearchQuery.trim()) {
      // Se não houver busca, colapsar tudo apenas se estiver expandido
      setIsDeadlinesExpanded(prev => prev ? false : prev);
      setExpandedCategories(prev => prev.size > 0 ? new Set() : prev);
      setExpandedQuestions(prev => prev.size > 0 ? new Set() : prev);
      return;
    }

    const match = searchInFAQ(debouncedSearchQuery);
    
    if (match) {
      if (match.type === 'deadlines') {
        setIsDeadlinesExpanded(true);
        // Scroll para o card de prazos
        setTimeout(() => {
          const element = document.querySelector('[data-category-id="deadlines"]');
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 100);
      } else if (match.type === 'category') {
        setExpandedCategories(prev => {
          if (prev.has(match.categoryId)) {
            return prev; // Já está expandido, não precisa atualizar
          }
          const newExpanded = new Set(prev);
          newExpanded.add(match.categoryId);
          return newExpanded;
        });
        // Scroll para a categoria
        setTimeout(() => {
          const element = document.querySelector(`[data-category-id="${match.categoryId}"]`);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 100);
      } else if (match.type === 'question') {
        // Expandir categoria
        setExpandedCategories(prev => {
          if (prev.has(match.categoryId)) {
            return prev; // Já está expandido
          }
          const newExpanded = new Set(prev);
          newExpanded.add(match.categoryId);
          return newExpanded;
        });

        // Expandir pergunta
        setTimeout(() => {
          setExpandedQuestions(prev => {
            if (prev.has(match.questionId)) {
              return prev; // Já está expandido
            }
            const newExpanded = new Set(prev);
            newExpanded.add(match.questionId);
            return newExpanded;
          });

          // Scroll para a pergunta
          setTimeout(() => {
            const element = document.querySelector(`[data-question-id="${match.questionId}"]`);
            if (element) {
              element.scrollIntoView({ behavior: 'smooth', block: 'center' });
              firstMatchRef.current = element as HTMLDivElement;
            }
          }, 150);
        }, 100);
      }
    }
  }, [debouncedSearchQuery]);

  const formatAnswer = (answer: string) => {
    // Se contém "|", transforma em lista
    if (answer.includes('|')) {
      const items = answer.split('|').map(item => item.trim()).filter(item => item);
      return (
        <ul>
          {items.map((item, index) => (
            <li key={index}>{formatTextWithLinks(item)}</li>
          ))}
        </ul>
      );
    }
    // Caso contrário, retorna o texto normal
    return <p>{formatTextWithLinks(answer)}</p>;
  };

  const formatTextWithLinks = (text: string) => {
    // Detecta emails
    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/g;
    // Detecta telefones (formato brasileiro)
    const phoneRegex = /(\(?\d{2}\)?\s?\d{4,5}-?\d{4})/g;
    
    const parts: (string | React.ReactElement)[] = [];
    let lastIndex = 0;
    let match;
    
    // Busca emails e telefones
    const allMatches: Array<{ index: number; length: number; type: 'email' | 'phone'; value: string }> = [];
    
    while ((match = emailRegex.exec(text)) !== null) {
      allMatches.push({ index: match.index, length: match[0].length, type: 'email', value: match[0] });
    }
    
    while ((match = phoneRegex.exec(text)) !== null) {
      allMatches.push({ index: match.index, length: match[0].length, type: 'phone', value: match[0] });
    }
    
    // Ordena por índice
    allMatches.sort((a, b) => a.index - b.index);
    
    allMatches.forEach((matchInfo) => {
      // Adiciona texto antes do match
      if (matchInfo.index > lastIndex) {
        parts.push(text.substring(lastIndex, matchInfo.index));
      }
      
      // Adiciona o link
      if (matchInfo.type === 'email') {
        parts.push(
          <a key={matchInfo.index} href={`mailto:${matchInfo.value}`} className={s['faq-link']}>
            {matchInfo.value}
          </a>
        );
      } else {
        parts.push(
          <a key={matchInfo.index} href={`tel:${matchInfo.value.replace(/\D/g, '')}`} className={s['faq-link']}>
            {matchInfo.value}
          </a>
        );
      }
      
      lastIndex = matchInfo.index + matchInfo.length;
    });
    
    // Adiciona texto restante
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }
    
    return parts.length > 0 ? <>{parts}</> : text;
  };

  // Função padrão para renderizar ícone se não for fornecida
  const defaultGetCategoryIcon = (iconName: string): React.ReactNode => {
    // Mapeamento padrão de emojis (para usuário)
    const emojiMap: Record<string, string> = {
      'person': '👤',
      'bag': '🛍️',
      'card': '💳',
      'return': '↩️',
      'bug': '🐛',
    };
    return <span style={{ fontSize: '20px' }}>{emojiMap[iconName] || '❓'}</span>;
  };

  const renderCategoryIcon = (category: FAQCategory) => {
    if (getCategoryIcon && category.icon) {
      return getCategoryIcon(category.icon);
    }
    if (category.icon) {
      return defaultGetCategoryIcon(category.icon);
    }
    return null;
  };

  // Obter cor da categoria (com fallback)
  const getCategoryColor = (category: FAQCategory): string => {
    return category.color || '#E6A57E';
  };

  return (
    <div className={s['faq-section']}>
      <h2 className={s['faq-title']}>Perguntas Frequentes</h2>

      <div className={s['faq-categories']}>
        {/* Card de Prazos Importantes (apenas se showDeadlines for true) */}
        {showDeadlines && deadlinesData.length > 0 && (
          <div className={s['faq-category']} data-category-id="deadlines">
            <button
              className={s['faq-category-header']}
              onClick={() => setIsDeadlinesExpanded(!isDeadlinesExpanded)}
              aria-expanded={isDeadlinesExpanded}
            >
              <div className={s['faq-category-icon']}>
                <FiClock size={24} />
              </div>
              <span className={s['faq-category-name']}>Prazos importantes</span>
              <div className={s['faq-chevron']}>
                {isDeadlinesExpanded ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
              </div>
            </button>
            {isDeadlinesExpanded && (
              <div className={s['faq-questions']}>
                <div className={s['deadlines-table-wrapper']}>
                  <table className={s['deadlines-table']}>
                    <thead>
                      <tr>
                        <th>Ação</th>
                        <th>Prazo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deadlinesData.map((item, index) => (
                        <tr key={index}>
                          <td className={s['deadline-action']}>{item.action}</td>
                          <td className={s['deadline-time']}>{item.deadline}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {faqData.map((category) => {
          const isCategoryExpanded = expandedCategories.has(category.id);

          // Filtrar perguntas se houver busca
          const filteredQuestions = debouncedSearchQuery.trim()
            ? category.questions.filter(q => {
                const lowerQuery = debouncedSearchQuery.toLowerCase();
                return (
                  q.question.toLowerCase().includes(lowerQuery) ||
                  q.answer.toLowerCase().includes(lowerQuery) ||
                  category.name.toLowerCase().includes(lowerQuery)
                );
              })
            : category.questions;

          // Se houver busca e não houver correspondências, não mostrar a categoria
          if (debouncedSearchQuery.trim() && filteredQuestions.length === 0 && !category.name.toLowerCase().includes(debouncedSearchQuery.toLowerCase())) {
            return null;
          }

          const categoryColor = getCategoryColor(category);

          return (
            <div
              key={category.id}
              className={s['faq-category']}
              data-category-id={category.id}
            >
              <button
                className={s['faq-category-header']}
                onClick={() => toggleCategory(category.id)}
                aria-expanded={isCategoryExpanded}
                style={{ borderLeftColor: categoryColor }}
              >
                <div className={s['faq-category-icon']} style={{ color: categoryColor }}>
                  {renderCategoryIcon(category)}
                </div>
                <span className={s['faq-category-name']}>{category.name}</span>
                <div className={s['faq-chevron']}>
                  {isCategoryExpanded ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
                </div>
              </button>

              {isCategoryExpanded && (
                <div className={s['faq-questions']}>
                  {filteredQuestions.length === 0 ? (
                    <div className={s['faq-empty']}>
                      <p>Nenhuma pergunta cadastrada nesta categoria ainda.</p>
                    </div>
                  ) : (
                    filteredQuestions.map((question) => {
                      const isQuestionExpanded = expandedQuestions.has(question.id);

                      return (
                        <div
                          key={question.id}
                          className={s['faq-question-item']}
                          data-question-id={question.id}
                          ref={firstMatchRef.current === null && searchQuery.trim() && (question.question.toLowerCase().includes(searchQuery.toLowerCase()) || question.answer.toLowerCase().includes(searchQuery.toLowerCase())) ? (el) => { firstMatchRef.current = el; } : undefined}
                        >
                          <button
                            className={s['faq-question-header']}
                            onClick={() => toggleQuestion(question.id)}
                            aria-expanded={isQuestionExpanded}
                          >
                            <span className={s['faq-question-text']}>{question.question}</span>
                            <div className={s['faq-chevron']}>
                              {isQuestionExpanded ? <FiChevronUp size={18} /> : <FiChevronDown size={18} />}
                            </div>
                          </button>

                          {isQuestionExpanded && (
                            <div className={s['faq-answer']}>
                              {formatAnswer(question.answer)}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
