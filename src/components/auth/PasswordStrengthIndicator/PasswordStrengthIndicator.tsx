import React from 'react';

interface PasswordStrengthIndicatorProps {
  password: string;
}

interface PasswordRequirement {
  label: string;
  test: (password: string) => boolean;
}

const requirements: PasswordRequirement[] = [
  {
    label: 'Mínimo 8 caracteres',
    test: (pwd) => pwd.length >= 8,
  },
  {
    label: 'Pelo menos uma letra minúscula',
    test: (pwd) => /[a-z]/.test(pwd),
  },
  {
    label: 'Pelo menos uma letra maiúscula',
    test: (pwd) => /[A-Z]/.test(pwd),
  },
  {
    label: 'Pelo menos um número',
    test: (pwd) => /\d/.test(pwd),
  },
  {
    label: 'Pelo menos um caractere especial (!@#$%^&*...)',
    // eslint-disable-next-line no-useless-escape -- \[ e \] necessários para match literal de [ e ]
    test: (pwd) => /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(pwd),
  },
];

export const PasswordStrengthIndicator: React.FC<PasswordStrengthIndicatorProps> = ({ password }) => {
  if (!password) {
    return null;
  }

  const allMet = requirements.every((req) => req.test(password));

  return (
    <div className="password-strength-indicator">
      <div className="password-requirements">
        {requirements.map((requirement, index) => {
          const isMet = requirement.test(password);
          return (
            <div
              key={index}
              className={`password-requirement ${isMet ? 'met' : 'unmet'}`}
            >
              <span className="requirement-icon">
                {isMet ? '✓' : '○'}
              </span>
              <span className="requirement-label">{requirement.label}</span>
            </div>
          );
        })}
      </div>
      {allMet && (
        <div className="password-strength-good">
          ✓ Senha atende todos os requisitos
        </div>
      )}
    </div>
  );
};

