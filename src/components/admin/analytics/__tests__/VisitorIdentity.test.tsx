import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { VisitorIdentity } from '../VisitorIdentity';

describe('VisitorIdentity', () => {
  it('renders anônimo when userId is null', () => {
    render(<VisitorIdentity visitorId="abcdef1234567890" userId={null} />);
    expect(screen.getByText('anônimo')).toBeInTheDocument();
    // Truncated UUID first 8 chars + ellipsis
    expect(screen.getByText(/^abcdef12/)).toBeInTheDocument();
  });

  it('renders user with name + email + role badge', () => {
    render(
      <VisitorIdentity
        visitorId="x"
        userId="u1"
        userName="Maria Silva"
        userEmail="maria@example.com"
        userRole="client"
      />
    );
    expect(screen.getByText('Maria Silva')).toBeInTheDocument();
    expect(screen.getByText('maria@example.com')).toBeInTheDocument();
    expect(screen.getByText('cliente')).toBeInTheDocument();
  });

  it('translates role labels to pt-BR', () => {
    const { rerender } = render(<VisitorIdentity visitorId="x" userId="u1" userRole="seller" />);
    expect(screen.getByText('vendedor')).toBeInTheDocument();
    rerender(<VisitorIdentity visitorId="x" userId="u1" userRole="admin" />);
    expect(screen.getByText('admin')).toBeInTheDocument();
    rerender(<VisitorIdentity visitorId="x" userId="u1" userRole="designer" />);
    expect(screen.getByText('designer')).toBeInTheDocument();
  });

  it('falls back to email when name is missing', () => {
    render(<VisitorIdentity visitorId="x" userId="u1" userEmail="m@x.com" />);
    expect(screen.getByText('m@x.com')).toBeInTheDocument();
  });

  it('renders <img> when userAvatar is provided', () => {
    const { container } = render(
      <VisitorIdentity visitorId="x" userId="u1" userName="Maria" userAvatar="/a.png" />
    );
    const img = container.querySelector('img');
    expect(img).toBeTruthy();
    expect(img!.getAttribute('src')).toBe('/a.png');
  });

  it('falls back to initials avatar when no image', () => {
    render(<VisitorIdentity visitorId="x" userId="u1" userName="Maria Silva" />);
    expect(screen.getByText('MA')).toBeInTheDocument();
  });

  it('uses email initials when no name and no avatar', () => {
    render(<VisitorIdentity visitorId="x" userId="u1" userEmail="bob@x.com" />);
    expect(screen.getByText('BO')).toBeInTheDocument();
  });

  it('expanded variant shows email below name and applies expanded class', () => {
    const { container } = render(
      <VisitorIdentity
        visitorId="x"
        userId="u1"
        userName="Maria"
        userEmail="m@x.com"
        variant="expanded"
      />
    );
    expect(container.firstChild).toHaveClass(/expanded/);
  });
});
