import React from 'react';
import { formatRelativeTime } from '@utils/analytics-format';

interface Props {
  ts: string | number;
  /** Optional title attribute (tooltip). If omitted, falls back to the ISO of `ts`. */
  title?: string;
}

export const RelativeTime: React.FC<Props> = ({ ts, title }) => {
  const iso = (() => {
    try {
      return new Date(typeof ts === 'string' ? ts : ts).toISOString();
    } catch {
      return undefined;
    }
  })();
  return (
    <time dateTime={iso} title={title ?? iso}>
      {formatRelativeTime(ts)}
    </time>
  );
};
