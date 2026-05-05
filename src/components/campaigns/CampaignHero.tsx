import React from 'react';
import s from './CampaignHero.module.css';

interface Props {
  name: string;
  subtitle?: string | null;
  description?: string | null;
  heroImageUrl?: string | null;
  themeColor?: string | null;
  backgroundColor?: string | null;
  compact?: boolean;
}

export const CampaignHero: React.FC<Props> = ({
  name,
  subtitle,
  description,
  heroImageUrl,
  themeColor,
  backgroundColor,
  compact,
}) => {
  const styleVars: React.CSSProperties = {
    ...(themeColor ? { ['--campaign-theme' as string]: themeColor } : {}),
    ...(backgroundColor ? { ['--campaign-bg' as string]: backgroundColor } : {}),
    ...(heroImageUrl ? { backgroundImage: `url(${heroImageUrl})` } : {}),
  };

  const hasContent = name || subtitle || description;

  return (
    <div className={`${s.hero} ${compact ? s.compact : ''}`} style={styleVars}>
      <div className={s.overlay}>
        {hasContent ? (
          <>
            <h1 className={s.title}>{name || 'Nome da campanha'}</h1>
            {subtitle && <p className={s.subtitle}>{subtitle}</p>}
            {description && <p className={s.description}>{description}</p>}
          </>
        ) : (
          <span className={s.placeholder}>Preencha os dados para visualizar</span>
        )}
      </div>
    </div>
  );
};
