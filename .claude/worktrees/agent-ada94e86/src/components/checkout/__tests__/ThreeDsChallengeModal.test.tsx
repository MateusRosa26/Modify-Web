import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ThreeDsChallengeModal } from '../ThreeDsChallengeModal';

describe('ThreeDsChallengeModal', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders iframe with the challenge URL', () => {
    const onComplete = vi.fn();
    const onTimeout = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={onComplete}
        onTimeout={onTimeout}
      />
    );
    const iframe = screen.getByTitle('Autenticação 3DS');
    expect(iframe).toHaveAttribute('src', 'https://bank.example.com/3ds');
  });

  it('shows loading spinner initially', () => {
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={vi.fn()}
        onTimeout={vi.fn()}
      />
    );
    expect(screen.getByText(/carregando/i)).toBeInTheDocument();
  });

  it('calls onComplete when postMessage status COMPLETE arrives', () => {
    const onComplete = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={onComplete}
        onTimeout={vi.fn()}
      />
    );
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'COMPLETE' } }));
    });
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('does not call onComplete for unrelated postMessages', () => {
    const onComplete = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={onComplete}
        onTimeout={vi.fn()}
      />
    );
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { status: 'OTHER' } }));
      window.dispatchEvent(new MessageEvent('message', { data: null }));
      window.dispatchEvent(new MessageEvent('message', { data: {} }));
    });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('calls onTimeout after 40 minutes', () => {
    const onTimeout = vi.fn();
    render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={vi.fn()}
        onTimeout={onTimeout}
      />
    );
    act(() => {
      vi.advanceTimersByTime(40 * 60 * 1000);
    });
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('removes event listener on unmount', () => {
    const removeEventListenerSpy = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(
      <ThreeDsChallengeModal
        challengeUrl="https://bank.example.com/3ds"
        onComplete={vi.fn()}
        onTimeout={vi.fn()}
      />
    );
    unmount();
    expect(removeEventListenerSpy).toHaveBeenCalledWith('message', expect.any(Function));
  });
});
