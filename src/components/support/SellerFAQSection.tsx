import React, { useState } from 'react';
import { 
  FiHome, 
  FiPackage, 
  FiTruck, 
  FiRotateCcw,
  FiCreditCard, 
  FiMessageCircle, 
  FiShield,
  FiHelpCircle,
  FiChevronDown,
  FiChevronUp,
  FiClock
} from 'react-icons/fi';
import { SELLER_FAQ_DATA } from '@/data/seller-faq-data';
import './SellerFAQSection.css';

export const SellerFAQSection: React.FC = () => {
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [expandedQuestions, setExpandedQuestions] = useState<Set<string>>(new Set());
  const [isDeadlinesExpanded, setIsDeadlinesExpanded] = useState(false);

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

  const getCategoryIcon = (iconName: string) => {
    const iconMap: Record<string, React.ReactNode> = {
      'store': <FiHome size={24} />,
      'package': <FiPackage size={24} />,
      'truck': <FiTruck size={24} />,
      'rotate-ccw': <FiRotateCcw size={24} />,
      'credit-card': <FiCreditCard size={24} />,
      'message-circle': <FiMessageCircle size={24} />,
      'shield': <FiShield size={24} />,
      'help-circle': <FiHelpCircle size={24} />,
    };
    return iconMap[iconName] || <FiHelpCircle size={24} />;
  };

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
    
    const parts: (string | JSX.Element)[] = [];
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
          <a key={matchInfo.index} href={`mailto:${matchInfo.value}`} className="faq-link">
            {matchInfo.value}
          </a>
        );
      } else {
        parts.push(
          <a key={matchInfo.index} href={`tel:${matchInfo.value.replace(/\D/g, '')}`} className="faq-link">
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

  const importantDeadlines = [
    {
      action: 'Postagem do pedido',
      deadline: 'até 2 dias úteis'
    },
    {
      action: 'Avaliar devolução recebida',
      deadline: '2 dias úteis (ou aceite automático)'
    },
    {
      action: 'Responder ticket de cliente',
      deadline: '24 horas úteis'
    },
    {
      action: 'Anexar NF-e',
      deadline: '2 dias úteis após pagamento'
    },
    {
      action: 'Validade da etiqueta',
      deadline: '7 dias corridos'
    }
  ];

  return (
    <div className="seller-faq-section">
      <h2 className="faq-title">Perguntas Frequentes</h2>
      
      <div className="faq-categories">
        {/* Card de Prazos Importantes */}
        <div className="faq-category">
          <button
            className="faq-category-header"
            onClick={() => setIsDeadlinesExpanded(!isDeadlinesExpanded)}
            aria-expanded={isDeadlinesExpanded}
          >
            <div className="faq-category-icon">
              <FiClock size={24} />
            </div>
            <span className="faq-category-name">Prazos importantes</span>
            <div className="faq-chevron">
              {isDeadlinesExpanded ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
            </div>
          </button>
          {isDeadlinesExpanded && (
            <div className="faq-questions">
              <div className="deadlines-table-wrapper">
                <table className="deadlines-table">
                  <thead>
                    <tr>
                      <th>Ação</th>
                      <th>Prazo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importantDeadlines.map((item, index) => (
                      <tr key={index}>
                        <td className="deadline-action">{item.action}</td>
                        <td className="deadline-time">{item.deadline}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        {SELLER_FAQ_DATA.map((category) => {
          const isCategoryExpanded = expandedCategories.has(category.id);
          
          return (
            <div key={category.id} className="faq-category">
              <button
                className="faq-category-header"
                onClick={() => toggleCategory(category.id)}
                aria-expanded={isCategoryExpanded}
              >
                <div className="faq-category-icon">
                  {getCategoryIcon(category.icon)}
                </div>
                <span className="faq-category-name">{category.name}</span>
                <div className="faq-chevron">
                  {isCategoryExpanded ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
                </div>
              </button>
              
              {isCategoryExpanded && (
                <div className="faq-questions">
                  {category.questions.length === 0 ? (
                    <div className="faq-empty">
                      <p>Nenhuma pergunta cadastrada nesta categoria ainda.</p>
                    </div>
                  ) : (
                    category.questions.map((question) => {
                      const isQuestionExpanded = expandedQuestions.has(question.id);
                      
                      return (
                        <div key={question.id} className="faq-question-item">
                          <button
                            className="faq-question-header"
                            onClick={() => toggleQuestion(question.id)}
                            aria-expanded={isQuestionExpanded}
                          >
                            <span className="faq-question-text">{question.question}</span>
                            <div className="faq-chevron">
                              {isQuestionExpanded ? <FiChevronUp size={18} /> : <FiChevronDown size={18} />}
                            </div>
                          </button>
                          
                          {isQuestionExpanded && (
                            <div className="faq-answer">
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

