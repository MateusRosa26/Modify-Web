import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import s from './Tooltip.module.css';

const TOOLTIP_GAP = 8;

export interface TooltipProps {
  /** Conteúdo do tooltip (explicação) */
  content: string;
  /** Elemento que dispara o tooltip no hover */
  children: React.ReactNode;
  /** Largura máxima do balão (px). Default 420; em telas pequenas usa até 92vw (responsivo) */
  maxWidth?: number;
  /** Posição preferida: 'top' | 'bottom'. Default 'top' */
  placement?: 'top' | 'bottom';
}

/**
 * Tooltip que exibe uma explicação ao passar o mouse sobre o conteúdo.
 * O balão é renderizado em portal (document.body) para não ser cortado por overflow do pai.
 * Acessível: usa role="tooltip" e referência por id no trigger.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  maxWidth = 420,
  placement = 'top',
}) => {
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null);
  const triggerRef = useRef<HTMLSpanElement>(null);
  const leaveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useRef(`tooltip-${Math.random().toString(36).slice(2, 9)}`).current;

  const clearLeaveTimeout = () => {
    if (leaveTimeoutRef.current) {
      clearTimeout(leaveTimeoutRef.current);
      leaveTimeoutRef.current = null;
    }
  };

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPosition({
      x: rect.left + rect.width / 2,
      y: placement === 'top' ? rect.top - TOOLTIP_GAP : rect.bottom + TOOLTIP_GAP,
    });
  };

  const handleMouseEnter = () => {
    clearLeaveTimeout();
    updatePosition();
    setVisible(true);
  };

  const handleMouseLeave = () => {
    leaveTimeoutRef.current = setTimeout(() => {
      setVisible(false);
      setPosition(null);
    }, 120);
  };

  const handleFocus = () => {
    clearLeaveTimeout();
    updatePosition();
    setVisible(true);
  };

  const handleBlur = () => {
    setVisible(false);
    setPosition(null);
  };

  useEffect(() => {
    return () => clearLeaveTimeout();
  }, []);

  /** Portal: position fixed; largura responsiva: até maxWidth em px, mas no máximo 92vw em telas pequenas */
  const bubbleStyle: React.CSSProperties =
    position != null
      ? {
          position: 'fixed',
          left: position.x,
          ...(placement === 'top'
            ? { bottom: `calc(100vh - ${position.y}px)` }
            : { top: `${position.y}px` }),
          transform: 'translateX(-50%)',
          marginTop: placement === 'bottom' ? `${TOOLTIP_GAP}px` : undefined,
          ['--tooltip-mw' as string]: `${maxWidth}px`,
          maxWidth: 'min(var(--tooltip-mw), 92vw)',
          zIndex: 10000,
        }
      : {};

  return (
    <>
      <span
        ref={triggerRef}
        className={s['tooltip-trigger']}
        tabIndex={0}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onFocus={handleFocus}
        onBlur={handleBlur}
        aria-describedby={visible ? id : undefined}
      >
        {children}
      </span>
      {visible &&
        position != null &&
        createPortal(
          <span
            id={id}
            role="tooltip"
            className={`${s['tooltip-bubble']} ${s['tooltip-bubble--portal']}`}
            style={bubbleStyle}
          >
            {content}
          </span>,
          document.body
        )}
    </>
  );
};
