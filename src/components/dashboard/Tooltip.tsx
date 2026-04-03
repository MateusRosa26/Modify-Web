import { useRef, useState, useCallback } from 'react';
import styles from './Tooltip.module.css';

interface TooltipProps {
  text: string;
  children: React.ReactNode;
}

export function Tooltip({ text, children }: TooltipProps) {
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const [align, setAlign] = useState<'center' | 'left' | 'right'>('center');

  const updatePosition = useCallback(() => {
    const wrapper = wrapperRef.current;
    const bubble = bubbleRef.current;
    if (!wrapper || !bubble) return;

    const wrapperRect = wrapper.getBoundingClientRect();
    const bubbleWidth = bubble.offsetWidth;
    const centerX = wrapperRect.left + wrapperRect.width / 2;

    if (centerX - bubbleWidth / 2 < 8) {
      setAlign('left');
    } else if (centerX + bubbleWidth / 2 > window.innerWidth - 8) {
      setAlign('right');
    } else {
      setAlign('center');
    }
  }, []);

  return (
    <span
      ref={wrapperRef}
      className={styles.wrapper}
      tabIndex={0}
      onMouseEnter={updatePosition}
      onFocus={updatePosition}
    >
      {children}
      <span
        ref={bubbleRef}
        className={`${styles.bubble} ${styles[align]}`}
        role="tooltip"
      >
        {text}
      </span>
    </span>
  );
}
