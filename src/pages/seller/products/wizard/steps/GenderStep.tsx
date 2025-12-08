// =====================================================
// PASSO 1: SELEÇÃO DE GÊNERO
// =====================================================

import React from 'react';
import GeneroFemininoIcon from '../../../../../assets/Icons/Cadastro de Produto/Genero Feminino.svg?url';
import GeneroMasculinoIcon from '../../../../../assets/Icons/Cadastro de Produto/Genero Masculino.svg?url';
import GeneroUnisexIcon from '../../../../../assets/Icons/Cadastro de Produto/Genero Unisex.svg?url';
import DicaIcon from '../../../assets/Icons/Cadastro de Produto/Dica.svg?url';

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
  const handleGenderSelect = (gender: 'FEMININO' | 'MASCULINO' | 'UNISEX') => {
    onUpdate({ gender });
  };

  return (
    <div className="gender-step">
      <div className="step-header">
        <h3>Gênero</h3>
        <p>Para quem é este produto?</p>
        <p className="step-description">
          Isso nos ajuda a mostrar as categorias certas para você
        </p>
      </div>

      <div className="gender-options">
        {/* Opção Feminino */}
        <div 
          className={`gender-option ${data.gender === 'FEMININO' ? 'selected' : ''}`}
          onClick={() => handleGenderSelect('FEMININO')}
        >
          <div className="gender-icon">
            <img src={GeneroFemininoIcon} alt="Gênero Feminino" />
          </div>
          <div className="gender-info">
            <h4>Feminino</h4>
            <p>Vestidos, blusas, saias, etc.</p>
          </div>
        </div>

        {/* Opção Masculino */}
        <div 
          className={`gender-option ${data.gender === 'MASCULINO' ? 'selected' : ''}`}
          onClick={() => handleGenderSelect('MASCULINO')}
        >
          <div className="gender-icon">
            <img src={GeneroMasculinoIcon} alt="Gênero Masculino" />
          </div>
          <div className="gender-info">
            <h4>Masculino</h4>
            <p>Camisas, calças, bermudas, etc.</p>
          </div>
        </div>

        {/* Opção Unisex */}
        <div 
          className={`gender-option ${data.gender === 'UNISEX' ? 'selected' : ''}`}
          onClick={() => handleGenderSelect('UNISEX')}
        >
          <div className="gender-icon">
            <img src={GeneroUnisexIcon} alt="Gênero Unisex" />
          </div>
          <div className="gender-info">
            <h4>Unisex</h4>
            <p>Acessórios, calçados, etc.</p>
          </div>
        </div>
      </div>

      {/* Dica */}
      <div className="step-tip">
        <div className="tip-icon">
          <img src={DicaIcon} alt="Dica" />
        </div>
        <div className="tip-content">
          <strong>Dica:</strong> Escolha o gênero que melhor descreve seu produto. 
          Isso ajuda os clientes a encontrar o que procuram.
        </div>
      </div>

      {/* Erros */}
      {errors.gender && (
        <div className="error-message">
          {errors.gender.map((error: string, index: number) => (
            <p key={index}>{error}</p>
          ))}
        </div>
      )}
    </div>
  );
};
