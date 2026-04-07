import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { ROUTES } from '@constants/routes';
import { FiPlus, FiEdit2, FiSave, FiX } from 'react-icons/fi';
import s from './AdminAffiliateTiersPage.module.css';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface AffiliateTier {
  id: string;
  name: string;
  commission_percent: number;
  min_sales_count: number;
  sort_order: number;
}

interface ReferralMilestone {
  id: string;
  required_referrals: number;
  reward_discount_percent: number;
  sort_order: number;
}

type TierDraft = Omit<AffiliateTier, 'id'>;
type MilestoneDraft = Omit<ReferralMilestone, 'id'>;

const emptyTier = (): TierDraft => ({
  name: '',
  commission_percent: 0,
  min_sales_count: 0,
  sort_order: 0,
});

const emptyMilestone = (): MilestoneDraft => ({
  required_referrals: 0,
  reward_discount_percent: 0,
  sort_order: 0,
});

/* ------------------------------------------------------------------ */
/*  Data hooks                                                         */
/* ------------------------------------------------------------------ */

const TIERS_KEY = ['admin', 'affiliate_tiers'] as const;
const MILESTONES_KEY = ['admin', 'referral_milestones'] as const;

function useTiers() {
  return useQuery({
    queryKey: TIERS_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('affiliate_tiers')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as AffiliateTier[];
    },
  });
}

function useMilestones() {
  return useQuery({
    queryKey: MILESTONES_KEY,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('referral_milestones')
        .select('*')
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data as ReferralMilestone[];
    },
  });
}

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */

export const AdminAffiliateTiersPage: React.FC = () => {
  const queryClient = useQueryClient();

  /* ---- Tiers state ---- */
  const { data: tiers = [], isLoading: tiersLoading } = useTiers();
  const [editingTierId, setEditingTierId] = useState<string | null>(null);
  const [tierDraft, setTierDraft] = useState<TierDraft>(emptyTier());
  const [creatingTier, setCreatingTier] = useState(false);
  const [tierError, setTierError] = useState<string | null>(null);

  /* ---- Milestones state ---- */
  const { data: milestones = [], isLoading: milestonesLoading } = useMilestones();
  const [editingMilestoneId, setEditingMilestoneId] = useState<string | null>(null);
  const [milestoneDraft, setMilestoneDraft] = useState<MilestoneDraft>(emptyMilestone());
  const [creatingMilestone, setCreatingMilestone] = useState(false);
  const [milestoneError, setMilestoneError] = useState<string | null>(null);

  /* ---- Tier mutations ---- */
  const upsertTier = useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: TierDraft }) => {
      if (id) {
        const { error } = await supabase
          .from('affiliate_tiers')
          .update(draft)
          .eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('affiliate_tiers')
          .insert(draft);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TIERS_KEY });
      setEditingTierId(null);
      setCreatingTier(false);
      setTierDraft(emptyTier());
      setTierError(null);
    },
    onError: (err: Error) => setTierError(err.message),
  });

  /* ---- Milestone mutations ---- */
  const upsertMilestone = useMutation({
    mutationFn: async ({ id, draft }: { id?: string; draft: MilestoneDraft }) => {
      if (id) {
        const { error } = await supabase
          .from('referral_milestones')
          .update(draft)
          .eq('id', id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('referral_milestones')
          .insert(draft);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: MILESTONES_KEY });
      setEditingMilestoneId(null);
      setCreatingMilestone(false);
      setMilestoneDraft(emptyMilestone());
      setMilestoneError(null);
    },
    onError: (err: Error) => setMilestoneError(err.message),
  });

  /* ---- Tier handlers ---- */
  const handleEditTier = (tier: AffiliateTier) => {
    setEditingTierId(tier.id);
    setTierDraft({
      name: tier.name,
      commission_percent: tier.commission_percent,
      min_sales_count: tier.min_sales_count,
      sort_order: tier.sort_order,
    });
    setTierError(null);
  };

  const handleSaveTier = (id?: string) => {
    if (!tierDraft.name.trim()) {
      setTierError('Nome é obrigatório.');
      return;
    }
    upsertTier.mutate({ id, draft: tierDraft });
  };

  const handleCancelTier = () => {
    setEditingTierId(null);
    setCreatingTier(false);
    setTierDraft(emptyTier());
    setTierError(null);
  };

  /* ---- Milestone handlers ---- */
  const handleEditMilestone = (m: ReferralMilestone) => {
    setEditingMilestoneId(m.id);
    setMilestoneDraft({
      required_referrals: m.required_referrals,
      reward_discount_percent: m.reward_discount_percent,
      sort_order: m.sort_order,
    });
    setMilestoneError(null);
  };

  const handleSaveMilestone = (id?: string) => {
    upsertMilestone.mutate({ id, draft: milestoneDraft });
  };

  const handleCancelMilestone = () => {
    setEditingMilestoneId(null);
    setCreatingMilestone(false);
    setMilestoneDraft(emptyMilestone());
    setMilestoneError(null);
  };

  return (
    <>
      <Helmet>
        <title>Tiers e Metas de Afiliados | Admin — Modify</title>
      </Helmet>

      <div className={s.container}>
        {/* Breadcrumb */}
        <nav className={s.breadcrumb}>
          <Link to={ROUTES.ADMIN_DASHBOARD}>Admin</Link>
          <span className={s.separator}>/</span>
          <span>Afiliados</span>
          <span className={s.separator}>/</span>
          <span className={s.current}>Tiers e Metas</span>
        </nav>

        <div className={s.header}>
          <h1>Tiers e Metas de Afiliados</h1>
        </div>

        {/* ============================================================ */}
        {/*  Section 1 — Tiers de Afiliados                              */}
        {/* ============================================================ */}
        <section className={s.section}>
          <h2>Tiers de Afiliados</h2>

          {tierError && <div className={s.error}>{tierError}</div>}

          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Comissão %</th>
                  <th>Vendas Mínimas</th>
                  <th>Ordem</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {tiersLoading && (
                  <tr>
                    <td colSpan={5} className={s.emptyCell}>
                      Carregando...
                    </td>
                  </tr>
                )}

                {!tiersLoading && tiers.length === 0 && !creatingTier && (
                  <tr>
                    <td colSpan={5} className={s.emptyCell}>
                      Nenhum tier cadastrado.
                    </td>
                  </tr>
                )}

                {tiers.map((tier) => {
                  const isEditing = editingTierId === tier.id;

                  if (isEditing) {
                    return (
                      <tr key={tier.id} className={s.rowEditing}>
                        <td>
                          <input
                            className={s.input}
                            value={tierDraft.name}
                            onChange={(e) => setTierDraft((d) => ({ ...d, name: e.target.value }))}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={0.1}
                            className={s.input}
                            value={tierDraft.commission_percent}
                            onChange={(e) =>
                              setTierDraft((d) => ({ ...d, commission_percent: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={s.input}
                            value={tierDraft.min_sales_count}
                            onChange={(e) =>
                              setTierDraft((d) => ({ ...d, min_sales_count: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={s.input}
                            value={tierDraft.sort_order}
                            onChange={(e) =>
                              setTierDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td>
                          <div className={s.actions}>
                            <button
                              className={s.btnPrimary}
                              disabled={upsertTier.isPending}
                              onClick={() => handleSaveTier(tier.id)}
                            >
                              <FiSave size={14} />
                              Salvar
                            </button>
                            <button className={s.btnSecondary} onClick={handleCancelTier}>
                              <FiX size={14} />
                              Cancelar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={tier.id}>
                      <td>{tier.name}</td>
                      <td>{tier.commission_percent}%</td>
                      <td>{tier.min_sales_count}</td>
                      <td>{tier.sort_order}</td>
                      <td>
                        <button
                          className={s.btnSecondary}
                          onClick={() => handleEditTier(tier)}
                          disabled={creatingTier || !!editingTierId}
                        >
                          <FiEdit2 size={14} />
                          Editar
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {/* New tier row */}
                {creatingTier && (
                  <tr className={s.rowCreating}>
                    <td>
                      <input
                        className={s.input}
                        placeholder="Nome do tier"
                        value={tierDraft.name}
                        onChange={(e) => setTierDraft((d) => ({ ...d, name: e.target.value }))}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        className={s.input}
                        value={tierDraft.commission_percent}
                        onChange={(e) =>
                          setTierDraft((d) => ({ ...d, commission_percent: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={s.input}
                        value={tierDraft.min_sales_count}
                        onChange={(e) =>
                          setTierDraft((d) => ({ ...d, min_sales_count: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={s.input}
                        value={tierDraft.sort_order}
                        onChange={(e) =>
                          setTierDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td>
                      <div className={s.actions}>
                        <button
                          className={s.btnPrimary}
                          disabled={upsertTier.isPending}
                          onClick={() => handleSaveTier()}
                        >
                          <FiSave size={14} />
                          Salvar
                        </button>
                        <button className={s.btnSecondary} onClick={handleCancelTier}>
                          <FiX size={14} />
                          Cancelar
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!creatingTier && !editingTierId && (
            <button
              className={`${s.btnPrimary} ${s.addBtn}`}
              onClick={() => {
                setCreatingTier(true);
                setTierDraft(emptyTier());
                setTierError(null);
              }}
            >
              <FiPlus size={14} />
              Novo Tier
            </button>
          )}
        </section>

        {/* ============================================================ */}
        {/*  Section 2 — Metas de Indicação                              */}
        {/* ============================================================ */}
        <section className={s.section}>
          <h2>Metas de Indicação</h2>

          {milestoneError && <div className={s.error}>{milestoneError}</div>}

          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>Indicações Necessárias</th>
                  <th>Cupom Desconto %</th>
                  <th>Ordem</th>
                  <th>Ações</th>
                </tr>
              </thead>
              <tbody>
                {milestonesLoading && (
                  <tr>
                    <td colSpan={4} className={s.emptyCell}>
                      Carregando...
                    </td>
                  </tr>
                )}

                {!milestonesLoading && milestones.length === 0 && !creatingMilestone && (
                  <tr>
                    <td colSpan={4} className={s.emptyCell}>
                      Nenhuma meta cadastrada.
                    </td>
                  </tr>
                )}

                {milestones.map((m) => {
                  const isEditing = editingMilestoneId === m.id;

                  if (isEditing) {
                    return (
                      <tr key={m.id} className={s.rowEditing}>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={s.input}
                            value={milestoneDraft.required_referrals}
                            onChange={(e) =>
                              setMilestoneDraft((d) => ({
                                ...d,
                                required_referrals: Number(e.target.value),
                              }))
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={0.1}
                            className={s.input}
                            value={milestoneDraft.reward_discount_percent}
                            onChange={(e) =>
                              setMilestoneDraft((d) => ({
                                ...d,
                                reward_discount_percent: Number(e.target.value),
                              }))
                            }
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={s.input}
                            value={milestoneDraft.sort_order}
                            onChange={(e) =>
                              setMilestoneDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td>
                          <div className={s.actions}>
                            <button
                              className={s.btnPrimary}
                              disabled={upsertMilestone.isPending}
                              onClick={() => handleSaveMilestone(m.id)}
                            >
                              <FiSave size={14} />
                              Salvar
                            </button>
                            <button className={s.btnSecondary} onClick={handleCancelMilestone}>
                              <FiX size={14} />
                              Cancelar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={m.id}>
                      <td>{m.required_referrals}</td>
                      <td>{m.reward_discount_percent}%</td>
                      <td>{m.sort_order}</td>
                      <td>
                        <button
                          className={s.btnSecondary}
                          onClick={() => handleEditMilestone(m)}
                          disabled={creatingMilestone || !!editingMilestoneId}
                        >
                          <FiEdit2 size={14} />
                          Editar
                        </button>
                      </td>
                    </tr>
                  );
                })}

                {/* New milestone row */}
                {creatingMilestone && (
                  <tr className={s.rowCreating}>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={s.input}
                        placeholder="0"
                        value={milestoneDraft.required_referrals}
                        onChange={(e) =>
                          setMilestoneDraft((d) => ({
                            ...d,
                            required_referrals: Number(e.target.value),
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        className={s.input}
                        placeholder="0"
                        value={milestoneDraft.reward_discount_percent}
                        onChange={(e) =>
                          setMilestoneDraft((d) => ({
                            ...d,
                            reward_discount_percent: Number(e.target.value),
                          }))
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={s.input}
                        placeholder="0"
                        value={milestoneDraft.sort_order}
                        onChange={(e) =>
                          setMilestoneDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td>
                      <div className={s.actions}>
                        <button
                          className={s.btnPrimary}
                          disabled={upsertMilestone.isPending}
                          onClick={() => handleSaveMilestone()}
                        >
                          <FiSave size={14} />
                          Salvar
                        </button>
                        <button className={s.btnSecondary} onClick={handleCancelMilestone}>
                          <FiX size={14} />
                          Cancelar
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!creatingMilestone && !editingMilestoneId && (
            <button
              className={`${s.btnPrimary} ${s.addBtn}`}
              onClick={() => {
                setCreatingMilestone(true);
                setMilestoneDraft(emptyMilestone());
                setMilestoneError(null);
              }}
            >
              <FiPlus size={14} />
              Nova Meta
            </button>
          )}
        </section>
      </div>
    </>
  );
};
