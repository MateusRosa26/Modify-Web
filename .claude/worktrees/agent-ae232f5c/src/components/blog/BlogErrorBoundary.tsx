/**
 * Error Boundary para páginas do blog
 * Captura erros de importação e dependências faltando
 */

import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class BlogErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('BlogErrorBoundary capturou um erro:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      const errorMessage = this.state.error?.message || '';
      const isDependencyError = 
        errorMessage.includes('gray-matter') ||
        errorMessage.includes('marked') ||
        errorMessage.includes('dompurify') ||
        errorMessage.includes('Cannot find module') ||
        errorMessage.includes('Failed to fetch dynamically imported module') ||
        errorMessage.includes('não está instalado');

      return (
        <div style={{ 
          padding: '3rem', 
          textAlign: 'center',
          maxWidth: '800px',
          margin: '0 auto',
          background: '#fafafa',
          minHeight: '100vh'
        }}>
          <div style={{
            background: '#fff',
            padding: '2rem',
            borderRadius: '12px',
            boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)'
          }}>
            <h1 style={{ color: '#e6a57e', marginBottom: '1rem', fontSize: '2rem' }}>Erro ao carregar Blog</h1>
            {isDependencyError ? (
              <>
                <p style={{ marginBottom: '1rem', color: '#666', fontSize: '1.1rem' }}>
                  As dependências do blog não estão instaladas.
                </p>
                <div style={{ 
                  background: '#f5f5f5', 
                  padding: '1.5rem', 
                  borderRadius: '8px',
                  textAlign: 'left',
                  marginTop: '1.5rem'
                }}>
                  <p style={{ fontWeight: 600, marginBottom: '0.75rem', color: '#343434' }}>Execute no terminal:</p>
                  <code style={{ 
                    display: 'block',
                    background: '#fff',
                    padding: '1rem',
                    borderRadius: '4px',
                    border: '1px solid #e5e7eb',
                    fontFamily: 'monospace',
                    fontSize: '0.9rem',
                    color: '#343434'
                  }}>
                    npm install gray-matter marked dompurify<br />
                    npm install --save-dev @types/dompurify
                  </code>
                </div>
                <p style={{ marginTop: '1.5rem', color: '#999', fontSize: '0.9rem' }}>
                  Após instalar, reinicie o servidor de desenvolvimento.
                </p>
              </>
            ) : (
              <>
                <p style={{ color: '#666', marginBottom: '1rem' }}>
                  {errorMessage || 'Ocorreu um erro ao carregar o blog.'}
                </p>
                <details style={{ textAlign: 'left', marginTop: '1rem' }}>
                  <summary style={{ cursor: 'pointer', color: '#e6a57e' }}>Detalhes do erro</summary>
                  <pre style={{ 
                    background: '#f5f5f5', 
                    padding: '1rem', 
                    borderRadius: '4px',
                    overflow: 'auto',
                    fontSize: '0.85rem',
                    marginTop: '0.5rem'
                  }}>
                    {this.state.error?.stack || String(this.state.error)}
                  </pre>
                </details>
              </>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
