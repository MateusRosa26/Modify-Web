import React from 'react';
import { formatPath } from '@utils/analytics-format';
import s from './JourneyBreadcrumb.module.css';

interface Props {
  paths: string[];
  /** Maximum visible items before showing the "+N" suffix. Defaults to 4. */
  max?: number;
}

export const JourneyBreadcrumb: React.FC<Props> = ({ paths, max = 4 }) => {
  if (!paths || paths.length === 0) {
    return <span className={s.empty}>—</span>;
  }
  const visible = paths.slice(0, max);
  const hidden = paths.length - visible.length;
  return (
    <ol className={s.list}>
      {visible.map((p, i) => {
        const last = i === visible.length - 1 && hidden === 0;
        return (
          <li key={`${i}:${p}`} className={s.item}>
            <code className={s.code}>{formatPath(p, 30)}</code>
            {!last && <span className={s.sep} aria-hidden="true">→</span>}
          </li>
        );
      })}
      {hidden > 0 && <li className={s.more}>+{hidden}</li>}
    </ol>
  );
};
