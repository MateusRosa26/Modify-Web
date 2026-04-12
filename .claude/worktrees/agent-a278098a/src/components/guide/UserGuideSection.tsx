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
  FiAward,
  FiSearch,
  FiBook,
  FiHeart
} from 'react-icons/fi';
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';
import GuiaVisualImage from '@assets/Icons/Guia/avatar-guia-visual.png';
import { USER_GUIDE_DATA } from '@/data/user-guide-data';
import s from './UserGuideSection.module.css';

interface UserGuideSectionProps {
  searchQuery?: string;
}

export const UserGuideSection: React.FC<UserGuideSectionProps> = ({ searchQuery = '' }) => {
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

    USER_GUIDE_DATA.forEach(topic => {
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
      'search': <FiSearch size={24} />,
      'book': <FiBook size={24} />,
      'alert-octagon': <FiAlertOctagon size={24} />,
      'heart': <FiHeart size={24} />,
    };
    return iconMap[iconName] || <FiHelpCircle size={24} />;
  };

  const formatContent = (content: string | undefined, sectionId?: string) => {
    // Se content não existe, retorna vazio
    if (!content) {
      return null;
    }
    
    // Se contém apenas "|" (lista simples com bullets)
    if (!content.includes('\n') && content.includes('|')) {
      const items = content.split('|').map(item => item.trim()).filter(item => item);
      const isForbidden = sectionId?.includes('conteudo-proibido') || sectionId?.includes('condutas-proibidas');
      const isPositive = sectionId?.includes('precisao-tolerancia') || sectionId?.includes('beneficios') || sectionId?.includes('como-usar') || sectionId?.includes('boas-praticas');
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
    let listCount = 0;
    let lastWasColonTitle = false;
    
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
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        parts.push(
          <p key={parts.length} style={{ fontWeight: 'bold', marginBottom: '4px' }}>
            {numberedMatch[1]}. {formatTextWithLinks(numberedMatch[2])}
          </p>
        );
        continue;
      }
      
      // Verifica se é linha com sub-bullet (começa com →)
      if (trimmed.startsWith('→')) {
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        const subItems: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('→')) {
          subItems.push(lines[i].trim().substring(1).trim());
          i++;
        }
        i--;
        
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
            listClassName = listCount === 0 ? s['guide-positive-list'] : s['guide-forbidden-list'];
            listCount++;
          } else {
            const isForbidden = sectionId?.includes('conteudo-proibido') || sectionId?.includes('condutas-proibidas');
            const isPositive = sectionId?.includes('precisao-tolerancia') || sectionId?.includes('beneficios') || sectionId?.includes('como-usar') || sectionId?.includes('boas-praticas');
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
        lastWasColonTitle = false;
        continue;
      }
      
      // Verifica se é uma dica com ícone de lâmpada (começa com [TIP] ou [LAMP])
      const tipMatch = trimmed.match(/^\[TIP\]\s*(.+)$/i) || trimmed.match(/^\[LAMP\]\s*(.+)$/i);
      if (tipMatch) {
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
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
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        parts.push(
          <p key={parts.length} className={s['guide-alert-title']}>
            <FiAlertOctagon className={s['guide-alert-icon']} />
            {formatTextWithLinks(alertMatch[1])}
          </p>
        );
        continue;
      }
      
      // Verifica se é um título com alerta (Atrasos: ou Penalidade:)
      const alertTitleMatch = trimmed.match(/^(Atrasos|Penalidade|Atenção):\s*$/);
      if (alertTitleMatch) {
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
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
        if (currentParagraph.length > 0) {
          const text = currentParagraph.join(' ').trim();
          if (text) {
            parts.push(<p key={parts.length}>{formatTextWithLinks(text)}</p>);
          }
          currentParagraph = [];
        }
        
        parts.push(
          <p key={parts.length} style={{ fontWeight: 'bold', marginBottom: '4px' }}>
            {formatTextWithLinks(trimmed)}
          </p>
        );
        lastWasColonTitle = true;
        continue;
      }
      
      // Se o último elemento foi um título com ":" e esta linha é texto simples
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

  const formatTextWithLinks = (text: string) => {
    const emailRegex = /([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+\.[a-zA-Z0-9_-]+)/g;
    const phoneRegex = /(\(?\d{2}\)?\s?\d{4,5}-?\d{4})/g;
    const markdownLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;

    const parts: (string | React.ReactElement)[] = [];
    let lastIndex = 0;
    let match;

    const allMatches: Array<{ index: number; length: number; type: 'email' | 'phone' | 'url'; value: string; label?: string }> = [];

    while ((match = emailRegex.exec(text)) !== null) {
      allMatches.push({ index: match.index, length: match[0].length, type: 'email', value: match[0] });
    }

    while ((match = phoneRegex.exec(text)) !== null) {
      allMatches.push({ index: match.index, length: match[0].length, type: 'phone', value: match[0] });
    }

    while ((match = markdownLinkRegex.exec(text)) !== null) {
      allMatches.push({ index: match.index, length: match[0].length, type: 'url', value: match[2], label: match[1] });
    }

    allMatches.sort((a, b) => a.index - b.index);

    // Links markdown têm prioridade: remove email/phone que caiam dentro deles
    const filteredMatches = allMatches.filter((m) =>
      m.type === 'url' ||
      !allMatches.some((other) => other.type === 'url' && other.index <= m.index && other.index + other.length >= m.index + m.length)
    );

    filteredMatches.forEach((matchInfo, matchIdx) => {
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
      } else if (matchInfo.type === 'url') {
        parts.push(
          <a key={matchInfo.index} href={matchInfo.value} target="_blank" rel="noopener noreferrer" className={s['guide-link']}>
            {matchInfo.label ?? matchInfo.value}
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
    ? USER_GUIDE_DATA.filter(topic => {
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
    : USER_GUIDE_DATA;

  if (USER_GUIDE_DATA.length === 0) {
    return (
      <div className={s['user-guide-section']}>
        <p className={s['guide-empty-message']}>
          O guia está sendo organizado. Em breve você encontrará todas as informações aqui.
        </p>
      </div>
    );
  }

  return (
    <div className={s['user-guide-section']}>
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

                      // Se tópico tem apenas uma section sem subsections, mostra conteúdo diretamente
                      const hasSingleSectionNoSubsections =
                        topic.sections.length === 1 &&
                        (!section.subsections || section.subsections.length === 0);

                      return (
                        <React.Fragment key={section.id}>
                          {hasSingleSectionNoSubsections ? (
                            // Renderização direta sem botão da section
                            <>
                              <div className={s['guide-section-content']}>
                                {section.content && formatContent(section.content, sectionId)}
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
                          ) : (
                            // Renderização normal com botão da section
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
                                    {sectionId.includes('guia-visual') ? (
                                      <div className={s['guide-visual-content']}>
                                        <div className={s['guide-visual-image-container']}>
                                          <img src={GuiaVisualImage} alt="Guia visual de medidas" width={300} height={450} loading="lazy" decoding="async" />
                                        </div>
                                        <div className={s['guide-visual-list']}>
                                          <div className={s['guide-visual-list-item']}>
                                            <span className={s['guide-visual-number']}>1</span>
                                            <span className={s['guide-visual-text']}>Ombro a ombro</span>
                                          </div>
                                          <div className={s['guide-visual-list-item']}>
                                            <span className={s['guide-visual-number']}>2</span>
                                            <span className={s['guide-visual-text']}>Tórax/Busto</span>
                                          </div>
                                          <div className={s['guide-visual-list-item']}>
                                            <span className={s['guide-visual-number']}>3</span>
                                            <span className={s['guide-visual-text']}>Cintura</span>
                                          </div>
                                          <div className={s['guide-visual-list-item']}>
                                            <span className={s['guide-visual-number']}>4</span>
                                            <span className={s['guide-visual-text']}>Quadril</span>
                                          </div>
                                          <div className={s['guide-visual-list-item']}>
                                            <span className={s['guide-visual-number']}>5</span>
                                            <span className={s['guide-visual-text']}>Comprimento</span>
                                          </div>
                                        </div>
                                      </div>
                                    ) : (
                                      section.content && formatContent(section.content, sectionId)
                                    )}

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
                                                  {subsectionId.includes('tipos-tags') ? (
                                                    <div className={s['guide-quality-badges']}>
                                                      <span className={`${s['quality-badge']} ${s['quality-badge-basico']}`}>Básico</span>
                                                      <span className={`${s['quality-badge']} ${s['quality-badge-qualidade']}`}>Qualidade</span>
                                                      <span className={`${s['quality-badge']} ${s['quality-badge-premium']}`}>Premium</span>
                                                      <span className={`${s['quality-badge']} ${s['quality-badge-alta-qualidade']}`}>Alta Qualidade</span>
                                                      <span className={`${s['quality-badge']} ${s['quality-badge-luxo']}`}>Luxo</span>
                                                    </div>
                                                  ) : (
                                                    formatContent(subsection.content, subsectionId)
                                                  )}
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
                          )}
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
