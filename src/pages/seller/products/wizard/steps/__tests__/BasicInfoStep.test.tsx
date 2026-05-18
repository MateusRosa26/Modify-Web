// src/pages/seller/products/wizard/steps/__tests__/BasicInfoStep.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { BasicInfoStep } from '../BasicInfoStep';

const baseData = {
  name: '',
  description: '',
  price: 0,
  cuidadosConservacao: '',
  sku: '',
};

describe('BasicInfoStep — input SKU', () => {
  it('renderiza input SKU com label e hint', () => {
    render(
      <BasicInfoStep
        data={baseData}
        onUpdate={vi.fn()}
        errors={{}}
      />
    );
    expect(screen.getByLabelText(/SKU/i)).toBeInTheDocument();
    expect(screen.getByText(/opcional/i)).toBeInTheDocument();
  });

  it('exibe valor inicial vindo de data.sku', () => {
    render(
      <BasicInfoStep
        data={{ ...baseData, sku: 'CAM-001' }}
        onUpdate={vi.fn()}
        errors={{}}
      />
    );
    expect(screen.getByLabelText(/SKU/i)).toHaveValue('CAM-001');
  });

  it('chama onUpdate ao digitar', () => {
    const onUpdate = vi.fn();
    render(
      <BasicInfoStep
        data={baseData}
        onUpdate={onUpdate}
        errors={{}}
      />
    );
    fireEvent.change(screen.getByLabelText(/SKU/i), { target: { value: 'CAM-002' } });
    expect(onUpdate).toHaveBeenCalledWith({ sku: 'CAM-002' });
  });

  it('respeita maxLength de 64', () => {
    render(
      <BasicInfoStep
        data={baseData}
        onUpdate={vi.fn()}
        errors={{}}
      />
    );
    expect(screen.getByLabelText(/SKU/i)).toHaveAttribute('maxLength', '64');
  });

  it('faz trim no blur e envia undefined se string ficar vazia', () => {
    const onUpdate = vi.fn();
    render(
      <BasicInfoStep
        data={{ ...baseData, sku: '   ' }}
        onUpdate={onUpdate}
        errors={{}}
      />
    );
    fireEvent.blur(screen.getByLabelText(/SKU/i));
    expect(onUpdate).toHaveBeenCalledWith({ sku: undefined });
  });

  it('faz trim no blur mantendo valor não-vazio', () => {
    const onUpdate = vi.fn();
    render(
      <BasicInfoStep
        data={{ ...baseData, sku: '  CAM-001  ' }}
        onUpdate={onUpdate}
        errors={{}}
      />
    );
    fireEvent.blur(screen.getByLabelText(/SKU/i));
    expect(onUpdate).toHaveBeenCalledWith({ sku: 'CAM-001' });
  });
});
