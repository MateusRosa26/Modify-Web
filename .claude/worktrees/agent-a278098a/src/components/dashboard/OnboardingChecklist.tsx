import { useState } from 'react';
import { FiCheckCircle, FiCircle, FiPackage, FiShare2, FiShoppingBag, FiArrowRight, FiCheck } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import styles from './OnboardingChecklist.module.css';

interface OnboardingChecklistProps {
  hasProducts: boolean;
  storeUrl: string;
  hasSales: boolean;
}

export function OnboardingChecklist({ hasProducts, storeUrl, hasSales }: OnboardingChecklistProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = () => {
    navigator.clipboard.writeText(storeUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const steps = [
    {
      id: 'products',
      label: 'Publique seu primeiro produto',
      description: 'Cadastre pelo menos um produto para sua loja ficar visível',
      done: hasProducts,
      icon: <FiPackage />,
      action: hasProducts ? undefined : { to: '/vendedor/produtos/novo', label: 'Cadastrar produto' },
    },
    {
      id: 'share',
      label: 'Compartilhe sua loja',
      description: 'Divulgue o link da sua loja nas redes sociais para atrair visitantes',
      done: false,
      icon: <FiShare2 />,
      action: { onClick: handleCopyLink, label: copied ? 'Link copiado!' : 'Copiar link da loja' },
    },
    {
      id: 'sales',
      label: 'Faça sua primeira venda',
      description: 'Quando sua primeira venda for confirmada, seus dados começam a aparecer aqui',
      done: hasSales,
      icon: <FiShoppingBag />,
    },
  ];

  const completedCount = [hasProducts, hasSales].filter(Boolean).length;

  if (hasProducts && hasSales) return null;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Primeiros passos</h2>
        <span className={styles.progress}>{completedCount}/2 completos</span>
      </div>
      <p className={styles.subtitle}>
        Complete estes passos para ativar seu dashboard com dados reais
      </p>
      <div className={styles.steps}>
        {steps.map((step) => (
          <div key={step.id} className={`${styles.step} ${step.done ? styles.stepDone : ''}`}>
            <div className={styles.stepIcon}>
              {step.done ? (
                <FiCheckCircle size={20} className={styles.checkDone} />
              ) : (
                <FiCircle size={20} className={styles.checkPending} />
              )}
            </div>
            <div className={styles.stepContent}>
              <div className={styles.stepRow}>
                <div>
                  <span className={styles.stepLabel}>{step.label}</span>
                  <p className={styles.stepDesc}>{step.description}</p>
                </div>
                {step.action && !step.done && (
                  'to' in step.action && step.action.to ? (
                    <Link to={step.action.to} className={styles.stepAction}>
                      {step.action.label} <FiArrowRight size={14} />
                    </Link>
                  ) : 'onClick' in step.action && step.action.onClick ? (
                    <button
                      type="button"
                      className={styles.stepAction}
                      onClick={step.action.onClick}
                    >
                      {step.action.label} {copied ? <FiCheck size={14} /> : <FiArrowRight size={14} />}
                    </button>
                  ) : null
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className={styles.demoHint}>
        <span>Quer ver como seu dashboard vai ficar?</span>
        <Link to="/vendedor/analises?demo" className={styles.demoLink}>
          Ver preview com dados de exemplo
        </Link>
      </div>
    </div>
  );
}
