import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SearchAutocomplete } from '@components/search/SearchAutocomplete';

// jsdom does not implement window.matchMedia — provide a minimal stub
function stubMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}
stubMatchMedia();

// Mock the autocomplete hook
vi.mock('@hooks/search/use-search-autocomplete', () => ({
  useSearchAutocomplete: vi.fn(() => ({ stores: [], products: [], isLoading: false })),
}));

// Mock navigate
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate };
});

function renderComponent() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <SearchAutocomplete />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

/** The input has aria-label="Campo de busca" and type="text" (role=textbox). */
function getInput() {
  return screen.getByLabelText('Campo de busca');
}

describe('SearchAutocomplete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stubMatchMedia();
  });

  it('renders search input', () => {
    renderComponent();
    expect(getInput()).toBeInTheDocument();
  });

  it('does not show dropdown with less than 2 chars', () => {
    renderComponent();
    fireEvent.change(getInput(), { target: { value: 'f' } });
    expect(screen.queryByText(/Ver todos/)).not.toBeInTheDocument();
  });

  it('clears input and closes on ESC', async () => {
    renderComponent();
    const input = getInput();
    fireEvent.change(input, { target: { value: 'frambo' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() => {
      expect((input as HTMLInputElement).value).toBe('');
    });
  });

  it('navigates to /search on Enter', async () => {
    renderComponent();
    const input = getInput();
    fireEvent.change(input, { target: { value: 'vestido' } });
    fireEvent.submit(input.closest('form')!);
    expect(mockNavigate).toHaveBeenCalledWith('/search?q=vestido');
  });

  it('shows store results when hook returns stores', async () => {
    const { useSearchAutocomplete } = await import('@hooks/search/use-search-autocomplete');
    (useSearchAutocomplete as ReturnType<typeof vi.fn>).mockReturnValue({
      stores: [{ id: 'store-1', brand_name: 'Framboesa Studio', profile_image: null, first_style_tag: 'Streetwear', product_count: 12 }],
      products: [],
      isLoading: false,
    });
    renderComponent();
    fireEvent.change(getInput(), { target: { value: 'frambo' } });
    await waitFor(() => {
      expect(screen.getByText('Lojas')).toBeInTheDocument();
      // HighlightMatch splits the name across <mark> + text nodes, so match by container textContent
      expect(
        screen.getByText((_content, el) => el?.textContent === 'Framboesa Studio')
      ).toBeInTheDocument();
    });
  });

  it('shows empty state when no results', async () => {
    const { useSearchAutocomplete } = await import('@hooks/search/use-search-autocomplete');
    (useSearchAutocomplete as ReturnType<typeof vi.fn>).mockReturnValue({
      stores: [],
      products: [],
      isLoading: false,
    });
    renderComponent();
    fireEvent.change(getInput(), { target: { value: 'xyzabc' } });
    await waitFor(() => {
      expect(screen.getByText(/Nenhum resultado/i)).toBeInTheDocument();
    });
  });
});
