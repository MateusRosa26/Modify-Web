import React, { useMemo } from 'react';
import { FiLayers } from 'react-icons/fi';
import s from './MaterialBadge.module.css';

export interface FabricMatrix {
  id: string;
  name: string;
  display_name: string;
  description?: string | null;
  fabric_type?: string | null;
}

export interface MaterialBadgeProps {
  fabricMatrix: FabricMatrix;
  className?: string;
}

export const MaterialBadge: React.FC<MaterialBadgeProps> = React.memo(({ 
  fabricMatrix,
  className = ''
}) => {
  const displayText = useMemo(
    () => (fabricMatrix.display_name || fabricMatrix.name || 'Material').toUpperCase(),
    [fabricMatrix.display_name, fabricMatrix.name]
  );

  return (
    <div className={`${s['material-badge-primary']} ${className}`}>
      <span className={s['material-icon']} aria-hidden="true"><FiLayers /></span>
      <span className={s['material-name']}>{displayText}</span>
    </div>
  );
});

MaterialBadge.displayName = 'MaterialBadge';
