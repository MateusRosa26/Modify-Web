import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AnalyticsFilters } from '../AnalyticsFilters';

describe('AnalyticsFilters', () => {
  it('renders period select with default 7d', () => {
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <AnalyticsFilters />
      </MemoryRouter>
    );
    const periodSelect = screen.getByLabelText(/período/i) as HTMLSelectElement;
    expect(periodSelect.value).toBe('7d');
  });

  it('changes period when user picks 30d', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <AnalyticsFilters />
      </MemoryRouter>
    );
    const periodSelect = screen.getByLabelText(/período/i);
    await user.selectOptions(periodSelect, '30d');
    expect((periodSelect as HTMLSelectElement).value).toBe('30d');
  });

  it('toggles includeBots checkbox', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/admin/analytics']}>
        <AnalyticsFilters />
      </MemoryRouter>
    );
    const cb = screen.getByLabelText(/incluir bots/i) as HTMLInputElement;
    expect(cb.checked).toBe(false);
    await user.click(cb);
    expect(cb.checked).toBe(true);
  });
});
