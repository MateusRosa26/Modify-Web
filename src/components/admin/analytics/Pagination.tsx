import React from 'react';
import s from './Pagination.module.css';

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({ page, pageSize, total, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  return (
    <div className={s['an-pag']}>
      <span className={s['an-pag__info']}>
        {from}–{to} de {total.toLocaleString('pt-BR')}
      </span>
      <div className={s['an-pag__buttons']}>
        <button
          type="button"
          className={s['an-pag__btn']}
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          ← Anterior
        </button>
        <span className={s['an-pag__current']}>
          {page} / {totalPages}
        </span>
        <button
          type="button"
          className={s['an-pag__btn']}
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          Próxima →
        </button>
      </div>
    </div>
  );
};
