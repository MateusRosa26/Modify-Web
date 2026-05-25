// =====================================================
// PASSO 1: SELEÇÃO DE GÊNERO
// =====================================================

import React from 'react';
import GeneroFemininoIcon from '@assets/Icons/Cadastro de Produto/Genero Feminino.svg?url';
import GeneroMasculinoIcon from '@assets/Icons/Cadastro de Produto/Genero Masculino.svg?url';
import DicaIcon from '@assets/Icons/Cadastro de Produto/Dica.svg?url';

interface StepProps {
  data: any;
  onUpdate: (updates: any) => void;
  onNext: () => void;
  onPrevious: () => void;
  errors: any;
  isLoading: boolean;
}

export const GenderStep: React.FC<StepProps> = ({
  data,
  onUpdate,
  errors
}) => {
  const currentGenders: string[] = data.genders || [];
  const currentPrimaryGender: string | null = data.primaryGender || null;

  const handleGenderToggle = (gender: 'FEMININO' | 'MASCULINO') => {
    const isSelected = currentGenders.includes(gender);

    // Não permitir desselecionar se for o único selecionado
    if (isSelected && currentGenders.length === 1) {
      return;
    }

    let newGenders: string[];
    let newPrimaryGender: string | null;

    if (isSelected) {
      // Remover do array
      newGenders = currentGenders.filter(g => g !== gender);
      // Se era o primário, o outro passa a ser primário
      newPrimaryGender = currentPrimaryGender === gender
        ? (newGenders[0] || null)
        : currentPrimaryGender;
    } else {
      // Adicionar ao array
      newGenders = [...currentGenders, gender];
      // Se não havia primário, este se torna primário
      newPrimaryGender = currentPrimaryGender || gender;
    }

    onUpdate({ genders: newGenders, primaryGender: newPrimaryGender });
  };

  return (
    <div className="gender-step">
      <div className="step-header">
        <h3>Gênero</h3>
        <p>Para quem foi pensado este produto?</p>
        <p className="step-description">
          Isso melhora os filtros, recomendações e a busca no app.
        </p>
      </div>

      <div className="gender-options">
        {/* Opção Feminino */}
        <div
          className={`gender-option ${currentGenders.includes('FEMININO') ? 'selected' : ''}`}
          onClick={() => handleGenderToggle('FEMININO')}
        >
          <div className="gender-icon">
            <img src={GeneroFemininoIcon} alt="Gênero Feminino" />
          </div>
          <div className="gender-info">
            <h4>Feminino</h4>
            <p>Vestidos, blusas, saias, etc.</p>
          </div>
          {currentGenders.includes('FEMININO') && currentPrimaryGender === 'FEMININO' && (
            <span className="gender-primary-badge">Principal</span>
          )}
        </div>

        {/* Opção Masculino */}
        <div
          className={`gender-option ${currentGenders.includes('MASCULINO') ? 'selected' : ''}`}
          onClick={() => handleGenderToggle('MASCULINO')}
        >
          <div className="gender-icon">
            <img src={GeneroMasculinoIcon} alt="Gênero Masculino" />
          </div>
          <div className="gender-info">
            <h4>Masculino</h4>
            <p>Camisas, calças, bermudas, etc.</p>
          </div>
          {currentGenders.includes('MASCULINO') && currentPrimaryGender === 'MASCULINO' && (
            <span className="gender-primary-badge">Principal</span>
          )}
        </div>
      </div>

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica:</strong> Isso garante que seu produto apareça nas buscas e filtros certos, com guias de medidas apropriados. Você pode selecionar os dois gêneros se o produto for unissex.
        </div>
      </div>

      {/* Erros */}
      {errors.genders && (
        <div className="error-message">
          {errors.genders.map((error: string, index: number) => (
            <p key={index}>{error}</p>
          ))}
        </div>
      )}
    </div>
  );
};
