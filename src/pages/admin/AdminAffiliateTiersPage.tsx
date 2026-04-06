import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import { ROUTES } from '@constants/routes';
import { FiPlus, FiEdit2, FiSave, FiX } from 'react-icons/fi';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

interface AffiliateTier {
  id: string;
  name: string;
  commission_percent: number;
  buyer_discount_percent: number;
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
  buyer_discount_percent: 0,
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
      buyer_discount_percent: tier.buyer_discount_percent,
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

  /* ---- Shared styles ---- */
  const thClass = 'px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500';
  const tdClass = 'px-4 py-3 text-sm text-gray-700';
  const inputClass =
    'w-full rounded border border-gray-300 px-2 py-1 text-sm focus:border-[#e6a57e] focus:outline-none focus:ring-1 focus:ring-[#e6a57e]';
  const btnPrimary =
    'inline-flex items-center gap-1.5 rounded bg-[#e6a57e] px-3 py-1.5 text-sm font-medium text-white transition hover:bg-[#d4956e] disabled:opacity-50';
  const btnSecondary =
    'inline-flex items-center gap-1.5 rounded border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-600 transition hover:bg-gray-50';

  return (
    <>
      <Helmet>
        <title>Tiers e Metas de Afiliados | Admin — Modify</title>
      </Helmet>

      <div className="mx-auto max-w-5xl px-4 py-8">
        {/* Breadcrumb */}
        <nav className="mb-6 text-sm text-gray-500">
          <Link to={ROUTES.ADMIN_DASHBOARD} className="hover:text-[#e6a57e]">
            Admin
          </Link>
          <span className="mx-2">/</span>
          <span>Afiliados</span>
          <span className="mx-2">/</span>
          <span className="font-medium text-gray-800">Tiers e Metas</span>
        </nav>

        <h1 className="mb-8 text-2xl font-bold text-gray-900">Tiers e Metas de Afiliados</h1>

        {/* ============================================================ */}
        {/*  Section 1 — Tiers de Afiliados                              */}
        {/* ============================================================ */}
        <section className="mb-12">
          <h2 className="mb-4 text-lg font-semibold text-gray-800">Tiers de Afiliados</h2>

          {tierError && (
            <div className="mb-3 rounded bg-red-50 px-4 py-2 text-sm text-red-600">{tierError}</div>
          )}

          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
            <table className="w-full table-auto">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className={thClass}>Nome</th>
                  <th className={thClass}>Comissão %</th>
                  <th className={thClass}>Desconto Comprador %</th>
                  <th className={thClass}>Vendas Mínimas</th>
                  <th className={thClass}>Ordem</th>
                  <th className={`${thClass} text-right`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {tiersLoading && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-sm text-gray-400">
                      Carregando...
                    </td>
                  </tr>
                )}

                {!tiersLoading && tiers.length === 0 && !creatingTier && (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-sm text-gray-400">
                      Nenhum tier cadastrado.
                    </td>
                  </tr>
                )}

                {tiers.map((tier) => {
                  const isEditing = editingTierId === tier.id;

                  if (isEditing) {
                    return (
                      <tr key={tier.id} className="bg-amber-50/40">
                        <td className={tdClass}>
                          <input
                            className={inputClass}
                            value={tierDraft.name}
                            onChange={(e) => setTierDraft((d) => ({ ...d, name: e.target.value }))}
                          />
                        </td>
                        <td className={tdClass}>
                          <input
                            type="number"
                            min={0}
                            step={0.1}
                            className={inputClass}
                            value={tierDraft.commission_percent}
                            onChange={(e) =>
                              setTierDraft((d) => ({ ...d, commission_percent: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td className={tdClass}>
                          <input
                            type="number"
                            min={0}
                            step={0.1}
                            className={inputClass}
                            value={tierDraft.buyer_discount_percent}
                            onChange={(e) =>
                              setTierDraft((d) => ({ ...d, buyer_discount_percent: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td className={tdClass}>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={inputClass}
                            value={tierDraft.min_sales_count}
                            onChange={(e) =>
                              setTierDraft((d) => ({ ...d, min_sales_count: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td className={tdClass}>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={inputClass}
                            value={tierDraft.sort_order}
                            onChange={(e) =>
                              setTierDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td className={`${tdClass} text-right`}>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              className={btnPrimary}
                              disabled={upsertTier.isPending}
                              onClick={() => handleSaveTier(tier.id)}
                            >
                              <FiSave size={14} />
                              Salvar
                            </button>
                            <button className={btnSecondary} onClick={handleCancelTier}>
                              <FiX size={14} />
                              Cancelar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={tier.id} className="hover:bg-gray-50">
                      <td className={tdClass}>{tier.name}</td>
                      <td className={tdClass}>{tier.commission_percent}%</td>
                      <td className={tdClass}>{tier.buyer_discount_percent}%</td>
                      <td className={tdClass}>{tier.min_sales_count}</td>
                      <td className={tdClass}>{tier.sort_order}</td>
                      <td className={`${tdClass} text-right`}>
                        <button
                          className={btnSecondary}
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
                  <tr className="bg-green-50/40">
                    <td className={tdClass}>
                      <input
                        className={inputClass}
                        placeholder="Nome do tier"
                        value={tierDraft.name}
                        onChange={(e) => setTierDraft((d) => ({ ...d, name: e.target.value }))}
                      />
                    </td>
                    <td className={tdClass}>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        className={inputClass}
                        value={tierDraft.commission_percent}
                        onChange={(e) =>
                          setTierDraft((d) => ({ ...d, commission_percent: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td className={tdClass}>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        className={inputClass}
                        value={tierDraft.buyer_discount_percent}
                        onChange={(e) =>
                          setTierDraft((d) => ({ ...d, buyer_discount_percent: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td className={tdClass}>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={inputClass}
                        value={tierDraft.min_sales_count}
                        onChange={(e) =>
                          setTierDraft((d) => ({ ...d, min_sales_count: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td className={tdClass}>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={inputClass}
                        value={tierDraft.sort_order}
                        onChange={(e) =>
                          setTierDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td className={`${tdClass} text-right`}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          className={btnPrimary}
                          disabled={upsertTier.isPending}
                          onClick={() => handleSaveTier()}
                        >
                          <FiSave size={14} />
                          Salvar
                        </button>
                        <button className={btnSecondary} onClick={handleCancelTier}>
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
              className={`${btnPrimary} mt-4`}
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
        <section>
          <h2 className="mb-4 text-lg font-semibold text-gray-800">Metas de Indicação</h2>

          {milestoneError && (
            <div className="mb-3 rounded bg-red-50 px-4 py-2 text-sm text-red-600">{milestoneError}</div>
          )}

          <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
            <table className="w-full table-auto">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className={thClass}>Indicações Necessárias</th>
                  <th className={thClass}>Cupom Desconto %</th>
                  <th className={thClass}>Ordem</th>
                  <th className={`${thClass} text-right`}>Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {milestonesLoading && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-sm text-gray-400">
                      Carregando...
                    </td>
                  </tr>
                )}

                {!milestonesLoading && milestones.length === 0 && !creatingMilestone && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-sm text-gray-400">
                      Nenhuma meta cadastrada.
                    </td>
                  </tr>
                )}

                {milestones.map((m) => {
                  const isEditing = editingMilestoneId === m.id;

                  if (isEditing) {
                    return (
                      <tr key={m.id} className="bg-amber-50/40">
                        <td className={tdClass}>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={inputClass}
                            value={milestoneDraft.required_referrals}
                            onChange={(e) =>
                              setMilestoneDraft((d) => ({
                                ...d,
                                required_referrals: Number(e.target.value),
                              }))
                            }
                          />
                        </td>
                        <td className={tdClass}>
                          <input
                            type="number"
                            min={0}
                            step={0.1}
                            className={inputClass}
                            value={milestoneDraft.reward_discount_percent}
                            onChange={(e) =>
                              setMilestoneDraft((d) => ({
                                ...d,
                                reward_discount_percent: Number(e.target.value),
                              }))
                            }
                          />
                        </td>
                        <td className={tdClass}>
                          <input
                            type="number"
                            min={0}
                            step={1}
                            className={inputClass}
                            value={milestoneDraft.sort_order}
                            onChange={(e) =>
                              setMilestoneDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                            }
                          />
                        </td>
                        <td className={`${tdClass} text-right`}>
                          <div className="flex items-center justify-end gap-2">
                            <button
                              className={btnPrimary}
                              disabled={upsertMilestone.isPending}
                              onClick={() => handleSaveMilestone(m.id)}
                            >
                              <FiSave size={14} />
                              Salvar
                            </button>
                            <button className={btnSecondary} onClick={handleCancelMilestone}>
                              <FiX size={14} />
                              Cancelar
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={m.id} className="hover:bg-gray-50">
                      <td className={tdClass}>{m.required_referrals}</td>
                      <td className={tdClass}>{m.reward_discount_percent}%</td>
                      <td className={tdClass}>{m.sort_order}</td>
                      <td className={`${tdClass} text-right`}>
                        <button
                          className={btnSecondary}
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
                  <tr className="bg-green-50/40">
                    <td className={tdClass}>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={inputClass}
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
                    <td className={tdClass}>
                      <input
                        type="number"
                        min={0}
                        step={0.1}
                        className={inputClass}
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
                    <td className={tdClass}>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className={inputClass}
                        placeholder="0"
                        value={milestoneDraft.sort_order}
                        onChange={(e) =>
                          setMilestoneDraft((d) => ({ ...d, sort_order: Number(e.target.value) }))
                        }
                      />
                    </td>
                    <td className={`${tdClass} text-right`}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          className={btnPrimary}
                          disabled={upsertMilestone.isPending}
                          onClick={() => handleSaveMilestone()}
                        >
                          <FiSave size={14} />
                          Salvar
                        </button>
                        <button className={btnSecondary} onClick={handleCancelMilestone}>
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
              className={`${btnPrimary} mt-4`}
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
