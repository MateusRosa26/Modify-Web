import React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@contexts/AuthContext';
import { useProfile } from '@hooks/profile/use-profile';
import { useUserPersonalData } from '@hooks/user/use-user-personal-data';
import s from './GenderPreferencePrompt.module.css';

type PreferenceValue = 'FEMININO' | 'MASCULINO' | 'TODOS';

const GENDER_TO_SEED: Record<string, PreferenceValue | null> = {
  FEMININO: 'FEMININO',
  MASCULINO: 'MASCULINO',
  PREFIRO_NAO_INFORMAR: null,
};

export const GenderPreferencePrompt: React.FC = () => {
  const { user } = useAuth();
  const { profile, isLoading } = useProfile();
  const { updatePersonalData } = useUserPersonalData();
  const queryClient = useQueryClient();

  if (!user || isLoading || !profile) return null;
  if (profile.preferred_gender != null) return null;
  if (profile.gender_prompt_dismissed_at != null) return null;

  const seeded: PreferenceValue | null =
    profile.gender ? GENDER_TO_SEED[profile.gender] ?? null : null;

  const choose = async (value: PreferenceValue) => {
    await updatePersonalData.mutateAsync({ preferred_gender: value });
    queryClient.invalidateQueries({ queryKey: ['homepage-products'] });
  };

  const dismiss = async () => {
    await updatePersonalData.mutateAsync({
      gender_prompt_dismissed_at: new Date().toISOString(),
    });
  };

  return (
    <section className={s.prompt} aria-label="Preferência de vitrine">
      <button
        type="button"
        aria-label="Fechar"
        className={s.close}
        onClick={dismiss}
      >×</button>
      <h3 className={s.title}>Pra quem você costuma comprar?</h3>
      <p className={s.subtitle}>Vamos priorizar essas peças na sua vitrine. Nada é escondido.</p>
      <div className={s.actions}>
        <button
          type="button"
          onClick={() => choose('FEMININO')}
          className={`${s.option} ${seeded === 'FEMININO' ? s.suggested : ''}`.trim()}
        >Feminino</button>
        <button
          type="button"
          onClick={() => choose('MASCULINO')}
          className={`${s.option} ${seeded === 'MASCULINO' ? s.suggested : ''}`.trim()}
        >Masculino</button>
        <button
          type="button"
          onClick={() => choose('TODOS')}
          className={s.option}
        >Tudo</button>
      </div>
    </section>
  );
};
