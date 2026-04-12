import React, { useState, useEffect } from 'react';
import { 
  FiUser,
  FiHome,
  FiPackage,
  FiSquare,
  FiStar,
  FiShield,
  FiShoppingBag,
  FiRotateCcw,
  FiCreditCard,
  FiMessageCircle,
  FiFileText,
  FiHelpCircle,
  FiChevronDown,
  FiChevronUp,
  FiAlertOctagon,
  FiMaximize2,
  FiAward
} from 'react-icons/fi';
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';
import { SELLER_GUIDE_DATA } from '@/data/seller-guide-data';
import s from './SellerGuideSection.module.css';

interface SellerGuideSectionProps {
  searchQuery?: string;
}

export const SellerGuideSection: React.FC<SellerGuideSectionProps> = ({ searchQuery = '' }) => {
  const [expandedTopics, setExpandedTopics] = useState<Set<string>>(new Set());
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set());
  const [expandedSubsections, setExpandedSubsections] = useState<Set<string>>(new Set());

  const toggleTopic = (topicId: string) => {
    const newExpanded = new Set(expandedTopics);
    if (newExpanded.has(topicId)) {
      newExpanded.delete(topicId);
    } else {
      newExpanded.add(topicId);
    }
    setExpandedTopics(newExpanded);
  };

  const toggleSection = (sectionId: string) => {
    const newExpanded = new Set(expandedSections);
    if (newExpanded.has(sectionId)) {
      newExpanded.delete(sectionId);
    } else {
      newExpanded.add(sectionId);
    }
    setExpandedSections(newExpanded);
  };

  const toggleSubsection = (subsectionId: string) => {
    const newExpanded = new Set(expandedSubsections);
    if (newExpanded.has(subsectionId)) {
      newExpanded.delete(subsectionId);
    } else {
      newExpanded.add(subsectionId);
    }
    setExpandedSubsections(newExpanded);
  };

  // Expandir automaticamente tópicos, seções e subseções que contêm o termo de busca
  useEffect(() => {
    if (!searchQuery.trim()) {
      // Se não há busca, mantém o estado atual (não colapsa automaticamente)
      return;
    }

    const lowerQuery = searchQuery.toLowerCase();
    const topicsToExpand = new Set<string>();
    const sectionsToExpand = new Set<string>();
    const subsectionsToExpand = new Set<string>();

    SELLER_GUIDE_DATA.forEach(topic => {
      const topicMatches = topic.title.toLowerCase().includes(lowerQuery);
      
      topic.sections.forEach(section => {
        const sectionId = `${topic.id}-${section.id}`;
        const sectionMatches = 
          section.title.toLowerCase().includes(lowerQuery) ||
          (section.content && section.content.toLowerCase().includes(lowerQuery));

        section.subsections?.forEach(subsection => {
          const subsectionId = `${sectionId}-${subsection.id}`;
          const subsectionMatches = 
            subsection.title.toLowerCase().includes(lowerQuery) ||
            (subsection.content && subsection.content.toLowerCase().includes(lowerQuery));

          if (subsectionMatches) {
            subsectionsToExpand.add(subsectionId);
            sectionsToExpand.add(sectionId);
            topicsToExpand.add(topic.id);
          }
        });

        if (sectionMatches) {
          sectionsToExpand.add(sectionId);
          topicsToExpand.add(topic.id);
        }
      });

      if (topicMatches) {
        topicsToExpand.add(topic.id);
      }
    });

    setExpandedTopics(topicsToExpand);
    setExpandedSections(sectionsToExpand);
    setExpandedSubsections(subsectionsToExpand);
  }, [searchQuery]);

  const getTopicIcon = (iconName: string) => {
    const iconMap: Record<string, React.ReactNode> = {
      'user-plus': <FiUser size={24} />,
      'user': <FiUser size={24} />,
      'home': <FiHome size={24} />,
      'package': <FiPackage size={24} />,
      'ruler': <FiMaximize2 size={24} />,
      'square': <FiSquare size={24} />,
      'star': <FiStar size={24} />,
      'award': <FiAward size={24} />,
      'shopping-bag': <FiShoppingBag size={24} />,
      'rotate-ccw': <FiRotateCcw size={24} />,
      'credit-card': <FiCreditCard size={24} />,
      'message-circle': <FiMessageCircle size={24} />,
      'file-text': <FiFileText size={24} />,
      'shield': <FiShield size={24} />,
      'help-circle': <FiHelpCircle size={24} />,
    };
    return iconMap[iconName] || <FiHelpCircle size={24} />;
  };

  const highlightSearchTerm = (text: string, query: string, keyPrefix: string = ''): (string | React.ReactElement)[] => {
    if (!query || !query.trim()) {
      return [text];
    }

    const lowerQuery = query.toLowerCase();
    const lowerText = text.toLowerCase();
    const parts: (string | React.ReactElement)[] = [];
    let lastIndex = 0;
    let searchIndex = lowerText.indexOf(lowerQuery, lastIndex);
    let matchCount = 0;

    while (searchIndex !== -1) {
      // Adiciona texto antes da correspondência
      if (searchIndex > lastIndex) {
        parts.push(text.substring(lastIndex, searchIndex));
      }

      // Adiciona o termo destacado
      const matchedText = text.substring(searchIndex, searchIndex + query.length);
      parts.push(
        <span
          key={`${keyPrefix}-highlight-${matchCount}`}
          style={{
            textDecoration: 'underline',
            textDecorationColor: '#E6A57E',
            textDecorationThickness: '2px',
            textUnderlineOffset: '2px'
          }}
        >
          {matchedText}
        </span>
      );

      lastIndex = searchIndex + query.length;
      searchIndex = lowerText.indexOf(lowerQuery, lastIndex);
      matchCount++;
    }

    // Adiciona texto restante
    if (lastIndex < text.length) {
      parts.push(text.substring(lastIndex));
    }

    return parts.length > 0 ? parts : [text];
  };

  const formatContent = (content: string, sectionId?: string) => {
    // Se contém apenas "|" (lista simples com bullets)
    if (!content.includes('\n') && content.includes('|')) {
      const items = content.split('|').map(item => item.trim()).filter(item => item);
      const isForbidden = sectionId?.includes('conteudo-proibido') || sectionId?.includes('condutas-proibidas');
      const isPositive = sectionId?.includes('precisao-tolerancia') || sectionId?.includes('beneficios-preencher-corretamente') || sectionId?.includes('como-usar') || sectionId?.includes('boas-praticas') || sectionId?.includes('boas-praticas-reduzir-devolucoes') || sectionId?.includes('nota-fisica-pacote');
      return (
        <ul className={isForbidden ? s['guide-forbidden-list'] : isPositive ? s['guide-positive-list'] : ''}>
          {items.map((item, index) => (
            <li key={index}>{formatTextWithLinks(item)}</li>
          ))}
        </ul>
      );
    }
    
    // Se contém quebras de linha, processa de forma mais complexa
    const parts: React.ReactElement[] = [];
    const lines = content.split('\n');
    let currentParagraph: string[] = [];
    const isComoPreencherCorretamente = sectionId?.includes('como-preencher-corretamente');
    let listCount = 0; // Contador para rastrear quantas listas foram processadas
    let lastWasColonTitle = false; // Flag para indicar se o último elemento foi um título com ":"
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();
      
      // Linha vazia - finaliza parágrafo atual
      if (!trimmed) {
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        continue;
      }
      
      // Verifica se é lista numerada (ex: "1. Título")
      const numberedMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
      if (numberedMatch) {
        // Finaliza parágrafo anterior
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        // Adiciona título do passo em negrito
        parts.push(
          <p key={parts.length} style={{ fontWeight: 'bold', marginBottom: '4px' }}>
            {numberedMatch[1]}. {formatTextWithLinks(numberedMatch[2])}
          </p>
        );
        continue;
      }
      
      // Verifica se é linha com sub-bullet (começa com →)
      if (trimmed.startsWith('→')) {
        // Finaliza parágrafo anterior
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        // Coleta todas as linhas consecutivas que começam com →
        const subItems: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('→')) {
          subItems.push(lines[i].trim().substring(1).trim());
          i++;
        }
        i--; // Ajusta o índice porque o for vai incrementar
        
        // Cria lista aninhada
        if (subItems.length > 0) {
          parts.push(
            <ul key={parts.length} className={s['guide-nested-list']}>
              {subItems.map((item, index) => (
                <li key={index}>{formatTextWithLinks(item)}</li>
              ))}
            </ul>
          );
        }
        continue;
      }
      
      // Verifica se contém "|" (lista com bullets dentro do texto)
      if (trimmed.includes('|')) {
        // Finaliza parágrafo anterior
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        const items = trimmed.split('|').map(item => item.trim()).filter(item => item);
        if (items.length > 0) {
          let listClassName = '';
          
          if (isComoPreencherCorretamente) {
            // Primeira lista (índice 0) = checkmarks, segunda lista (índice 1) = X
            listClassName = listCount === 0 ? s['guide-positive-list'] : s['guide-forbidden-list'];
            listCount++;
          } else {
            // Lógica padrão para outras seções
            const isForbidden = sectionId?.includes('conteudo-proibido') || sectionId?.includes('condutas-proibidas');
            const isPositive = sectionId?.includes('precisao-tolerancia') || sectionId?.includes('beneficios-preencher-corretamente') || sectionId?.includes('como-usar') || sectionId?.includes('boas-praticas') || sectionId?.includes('boas-praticas-reduzir-devolucoes') || sectionId?.includes('nota-fisica-pacote');
            listClassName = isForbidden ? s['guide-forbidden-list'] : isPositive ? s['guide-positive-list'] : '';
          }

          parts.push(
            <ul key={parts.length} className={listClassName}>
              {items.map((item, index) => (
                <li key={index}>{formatTextWithLinks(item)}</li>
              ))}
            </ul>
          );
        }
        lastWasColonTitle = false; // Reseta flag após processar lista
        continue;
      }
      
      // Verifica se é uma dica com ícone de lâmpada (começa com [TIP] ou [LAMP])
      const tipMatch = trimmed.match(/^\[TIP\]\s*(.+)$/i) || trimmed.match(/^\[LAMP\]\s*(.+)$/i);
      if (tipMatch) {
        // Finaliza parágrafo anterior
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        // Adiciona parágrafo com ícone de lâmpada
        parts.push(
          <p key={parts.length} className={s['guide-tip-with-icon']}>
            <img src={DicaIcon} alt="Dica" className={s['guide-tip-icon']} width={22} height={22} loading="lazy" decoding="async" />
            {formatTextWithLinks(tipMatch[1])}
          </p>
        );
        continue;
      }
      
      // Verifica se é um parágrafo com alerta (começa com [ALERT])
      const alertMatch = trimmed.match(/^\[ALERT\]\s*(.+)$/i);
      if (alertMatch) {
        // Finaliza parágrafo anterior
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        // Adiciona parágrafo com ícone de alerta
        parts.push(
          <p key={parts.length} className={s['guide-alert-title']}>
            <FiAlertOctagon className={s['guide-alert-icon']} />
            {formatTextWithLinks(alertMatch[1])}
          </p>
        );
        continue;
      }
      
      // Verifica se é um título com alerta (Atrasos: ou Penalidade:)
      const alertTitleMatch = trimmed.match(/^(Atrasos|Penalidade):\s*$/);
      if (alertTitleMatch) {
        // Finaliza parágrafo anterior
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        // Adiciona título com ícone de alerta
        parts.push(
          <p key={parts.length} className={s['guide-alert-title']}>
            <FiAlertOctagon className={s['guide-alert-icon']} />
            <span style={{ fontWeight: 'bold' }}>{trimmed}</span>
          </p>
        );
        continue;
      }
      
      // Verifica se é um título que termina com ":" (para renderizar em negrito)
      if (trimmed.endsWith(':') && !trimmed.match(/^(\d+)\./)) {
        // Finaliza parágrafo anterior
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        // Adiciona título em negrito
        parts.push(
          <p key={parts.length} style={{ fontWeight: 'bold', marginBottom: '4px' }}>
            {formatTextWithLinks(trimmed)}
          </p>
        );
        lastWasColonTitle = true;
        continue;
      }
      
      // Se o último elemento foi um título com ":" e esta linha é texto simples (sem |, sem →, etc)
      // renderiza como lista de um item
      if (lastWasColonTitle && trimmed && !trimmed.includes('|') && !trimmed.startsWith('→') && !trimmed.match(/^(\d+)\./) && !trimmed.endsWith(':')) {
        parts.push(
          <ul key={parts.length}>
            <li>{formatTextWithLinks(trimmed)}</li>
          </ul>
        );
        lastWasColonTitle = false;
        continue;
      }
      
      lastWasColonTitle = false;
      
      // Texto normal - adiciona ao parágrafo atual
      currentParagraph.push(trimmed);
    }
    
    // Finaliza último parágrafo
    if (currentParagraph.length > 0) {
      const text = currentParagraph.join(' ').trim();
      if (text) {
        parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
      }
    }
    
    return parts.length > 0 ? <>{parts}</> : <p>{formatTextWithLinks(content)}</p>;
  };

  const formatTextWithLinks = (text: string) => {
    // Detecta emails
    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/g;
    // Detecta telefones (formato brasileiro)
    const phoneRegex = /(\(?\d{2}\)?\s?\d{4,5}-?\d{4})/g;
    
    const parts: (string | React.ReactElement)[] = [];
    let lastIndex = 0;
    let match;
    
    const allMatches: Array<{ index: number; length: number; type: 'email' | 'phone'; value: string }> = [];
    
    while ((match = emailRegex.exec(text)) !== null) {
      allMatches.push({ index: match.index, length: match[0].length, type: 'email', value: match[0] });
    }
    
    while ((match = phoneRegex.exec(text)) !== null) {
      allMatches.push({ index: match.index, length: match[0].length, type: 'phone', value: match[0] });
    }
    
    allMatches.sort((a, b) => a.index - b.index);
    
    allMatches.forEach((matchInfo, matchIdx) => {
      if (matchInfo.index > lastIndex) {
        const segment = text.substring(lastIndex, matchInfo.index);
        // Aplica highlight no segmento de texto
        if (searchQuery.trim()) {
          const highlighted = highlightSearchTerm(segment, searchQuery.trim(), `link-text-${matchIdx}`);
          parts.push(...highlighted);
        } else {
          parts.push(segment);
        }
      }
      
      if (matchInfo.type === 'email') {
        parts.push(
          <a key={matchInfo.index} href={`mailto:${matchInfo.value}`} className={s['guide-link']}>
            {matchInfo.value}
          </a>
        );
      } else {
        parts.push(
          <a key={matchInfo.index} href={`tel:${matchInfo.value.replace(/\D/g, '')}`} className={s['guide-link']}>
            {matchInfo.value}
          </a>
        );
      }
      
      lastIndex = matchInfo.index + matchInfo.length;
    });
    
    if (lastIndex < text.length) {
      const segment = text.substring(lastIndex);
      // Aplica highlight no segmento final
      if (searchQuery.trim()) {
        const highlighted = highlightSearchTerm(segment, searchQuery.trim(), `link-text-final`);
        parts.push(...highlighted);
      } else {
        parts.push(segment);
      }
    }
    
    return parts.length > 0 ? <>{parts}</> : text;
  };

  // Filtrar tópicos se houver busca
  const filteredTopics = searchQuery.trim()
    ? SELLER_GUIDE_DATA.filter(topic => {
        const lowerQuery = searchQuery.toLowerCase();
        return (
          topic.title.toLowerCase().includes(lowerQuery) ||
          topic.sections.some(section => 
            section.title.toLowerCase().includes(lowerQuery) ||
            (section.content && section.content.toLowerCase().includes(lowerQuery)) ||
            section.subsections?.some(sub => 
              sub.title.toLowerCase().includes(lowerQuery) ||
              (sub.content && sub.content.toLowerCase().includes(lowerQuery))
            )
          )
        );
      })
    : SELLER_GUIDE_DATA;

  if (SELLER_GUIDE_DATA.length === 0) {
    return (
      <div className={s['seller-guide-section']}>
        <p className={s['guide-empty-message']}>
          O guia está sendo organizado. Em breve você encontrará todas as informações aqui.
        </p>
      </div>
    );
  }

  return (
    <div className={s['seller-guide-section']}>
      <div className={s['guide-topics']}>
        {filteredTopics.map((topic) => {
          const isTopicExpanded = expandedTopics.has(topic.id);

          return (
            <div key={topic.id} className={s['guide-topic']}>
              <button
                className={s['guide-topic-header']}
                onClick={() => toggleTopic(topic.id)}
                aria-expanded={isTopicExpanded}
              >
                <div className={s['guide-topic-icon']}>
                  {getTopicIcon(topic.icon)}
                </div>
                <span className={s['guide-topic-title']}>
                  {searchQuery.trim()
                    ? <>{highlightSearchTerm(topic.title, searchQuery.trim(), `topic-${topic.id}`)}</>
                    : topic.title}
                </span>
                <div className={s['guide-chevron']}>
                  {isTopicExpanded ? <FiChevronUp size={20} /> : <FiChevronDown size={20} />}
                </div>
              </button>

              {isTopicExpanded && (
                <div className={s['guide-sections']}>
                  {topic.sections.length === 0 ? (
                    <div className={s['guide-empty']}>
                      <p>Nenhuma seção cadastrada neste tópico ainda.</p>
                    </div>
                  ) : (
                    topic.sections.map((section) => {
                      const sectionId = `${topic.id}-${section.id}`;
                      const isSectionExpanded = expandedSections.has(sectionId);

                      return (
                        <React.Fragment key={section.id}>
                          <div className={s['guide-section-item']}>
                            <button
                              className={s['guide-section-header']}
                              onClick={() => toggleSection(sectionId)}
                              aria-expanded={isSectionExpanded}
                            >
                              <span className={s['guide-section-title']}>
                                {searchQuery.trim()
                                  ? <>{highlightSearchTerm(section.title, searchQuery.trim(), `section-${section.id}`)}</>
                                  : section.title}
                              </span>
                              <div className={s['guide-chevron']}>
                                {isSectionExpanded ? <FiChevronUp size={18} /> : <FiChevronDown size={18} />}
                              </div>
                            </button>

                            {isSectionExpanded && (
                              <>
                                <div className={s['guide-section-content']}>
                                  {formatContent(section.content, sectionId)}

                                  {section.subsections && section.subsections.length > 0 && (
                                    <div className={s['guide-subsections']}>
                                      {section.subsections.map((subsection) => {
                                        const subsectionId = `${sectionId}-${subsection.id}`;
                                        const isSubsectionExpanded = expandedSubsections.has(subsectionId);

                                        return (
                                          <div key={subsection.id} className={s['guide-subsection-item']}>
                                            <button
                                              className={s['guide-subsection-header']}
                                              onClick={() => toggleSubsection(subsectionId)}
                                              aria-expanded={isSubsectionExpanded}
                                            >
                                              <span className={s['guide-subsection-title']}>
                                                {searchQuery.trim()
                                                  ? <>{highlightSearchTerm(subsection.title, searchQuery.trim(), `subsection-${subsection.id}`)}</>
                                                  : subsection.title}
                                              </span>
                                              <div className={s['guide-chevron']}>
                                                {isSubsectionExpanded ? <FiChevronUp size={16} /> : <FiChevronDown size={16} />}
                                              </div>
                                            </button>

                                            {isSubsectionExpanded && (
                                              <div className={s['guide-subsection-content']}>
                                                {formatContent(subsection.content, subsectionId)}
                                              </div>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                                {section.note && (
                                  <div className={s['guide-section-note']}>
                                    <div className={s['guide-section-note-content']}>
                                      <div className={s['guide-section-note-icon']}></div>
                                      {section.note.match(/^\[TIP\]\s*(.+)$/i) ? (
                                        <p className={s['guide-tip-with-icon']}>
                                          <img src={DicaIcon} alt="Dica" className={s['guide-tip-icon']} width={22} height={22} loading="lazy" decoding="async" />
                                          {formatTextWithLinks(section.note.replace(/^\[TIP\]\s*/i, ''))}
                                        </p>
                                      ) : (
                                        <p>{section.note}</p>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </>
                            )}
                          </div>
                        </React.Fragment>
                      );
                    })
                  )}

                  {topic.tip && (
                    <div className={s['guide-topic-tip']}>
                      <div className={s['guide-topic-tip-content']}>
                        <div className={s['guide-topic-tip-icon']}></div>
                        <p>{topic.tip}</p>
                      </div>
                    </div>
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
