import React from 'react';
import s from './VisitorIdentity.module.css';

interface Props {
  visitorId: string;
  userId: string | null;
  userEmail?: string | null;
  userName?: string | null;
  userRole?: string | null;
  userAvatar?: string | null;
  variant?: 'compact' | 'expanded';
}

const ROLE_LABEL: Record<string, string> = {
  client: 'cliente',
  seller: 'vendedor',
  admin: 'admin',
  designer: 'designer',
};

function initialsOf(name?: string | null, email?: string | null): string {
  const source = (name ?? email ?? '?').trim();
  if (!source) return '??';
  return source.slice(0, 2).toUpperCase();
}

export const VisitorIdentity: React.FC<Props> = ({
  visitorId, userId, userEmail, userName, userRole, userAvatar, variant = 'compact',
}) => {
  if (!userId) {
    return (
      <div className={`${s.root} ${s.anon}`}>
        <span className={s.iconAnon} aria-hidden>🕶</span>
        <div className={s.body}>
          <div className={s.name}>anônimo</div>
          <code className={s.id}>{visitorId.slice(0, 8)}…</code>
        </div>
      </div>
    );
  }

  const displayName = userName ?? userEmail ?? 'usuário';
  const initials = initialsOf(userName, userEmail);
  const roleLabel = userRole ? (ROLE_LABEL[userRole] ?? userRole) : null;

  return (
    <div className={`${s.root} ${s[variant]}`}>
      {userAvatar ? (
        <img className={s.avatar} src={userAvatar} alt="" />
      ) : (
        <span className={s.avatar} aria-hidden>{initials}</span>
      )}
      <div className={s.body}>
        <div className={s.name}>{displayName}</div>
        {userEmail && userEmail !== displayName && <div className={s.email}>{userEmail}</div>}
        {roleLabel && <span className={s.role}>{roleLabel}</span>}
      </div>
    </div>
  );
};
