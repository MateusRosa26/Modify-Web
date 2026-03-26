import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Tooltip } from './Tooltip';

describe('Tooltip', () => {

  describe('acessibilidade por teclado', () => {

    it('exibe o tooltip ao receber foco via teclado', () => {
      const { container } = render(
        <Tooltip content="Esgotado no momento">
          <button disabled>P</button>
        </Tooltip>
      );
      // The trigger is the outer span wrapping children
      const trigger = container.firstElementChild as HTMLElement;
      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    it('oculta o tooltip ao perder foco', async () => {
      const { container } = render(
        <Tooltip content="Esgotado no momento">
          <button disabled>P</button>
        </Tooltip>
      );
      const trigger = container.firstElementChild as HTMLElement;
      fireEvent.focus(trigger);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      fireEvent.blur(trigger);
      await waitFor(() => {
        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      });
    });

    it('trigger tem tabIndex para ser alcançável pelo teclado', () => {
      const { container } = render(
        <Tooltip content="Dica">
          <button disabled>X</button>
        </Tooltip>
      );
      const trigger = container.firstElementChild as HTMLElement;
      expect(trigger).toHaveAttribute('tabindex', '0');
    });

  });

});
