import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Tooltip } from './Tooltip';

describe('Tooltip', () => {

  describe('acessibilidade por teclado', () => {

    it('exibe o tooltip ao receber foco via teclado', () => {
      render(
        <Tooltip content="Esgotado no momento">
          <button disabled>P</button>
        </Tooltip>
      );
      const trigger = document.querySelector('.tooltip-trigger') as HTMLElement;
      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    it('oculta o tooltip ao perder foco', async () => {
      render(
        <Tooltip content="Esgotado no momento">
          <button disabled>P</button>
        </Tooltip>
      );
      const trigger = document.querySelector('.tooltip-trigger') as HTMLElement;
      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      fireEvent.blur(trigger);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('trigger tem tabIndex para ser alcançável pelo teclado', () => {
      render(
        <Tooltip content="Dica">
          <button disabled>X</button>
        </Tooltip>
      );
      const trigger = document.querySelector('.tooltip-trigger') as HTMLElement;
      expect(trigger).toHaveAttribute('tabindex', '0');
    });

  });

});
