import React from 'react';
import { FiClock, FiXCircle } from 'react-icons/fi';
import s from './ApprovalStatusBanner.module.css';

interface Props {
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason: string | null;
}

export const ApprovalStatusBanner: React.FC<Props> = ({ status, rejectionReason }) => {
  if (status === 'approved') return null;

  if (status === 'pending') {
    return (
      <div className={s.banner} role="status" data-variant="pending">
        <FiClock aria-hidden />
        <div>
          <strong>Sua loja está em análise</strong>
          <p>
            Você pode cadastrar produtos como rascunho enquanto isso. Avisamos por email quando
            aprovado.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={s.banner} role="alert" data-variant="rejected">
      <FiXCircle aria-hidden />
      <div>
        <strong>Sua loja foi reprovada</strong>
        {rejectionReason && <p>Motivo: {rejectionReason}</p>}
        <p>
          Entre em contato: <a href="mailto:contato@modifybr.com">contato@modifybr.com</a>
        </p>
      </div>
    </div>
  );
};
