import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { validateEmailForLogin, validatePasswordForLogin } from '../utils/validation';

interface TestAuthProps {
  onDashboardAccess?: () => void;
}

export const TestAuth: React.FC<TestAuthProps> = ({ onDashboardAccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [user, setUser] = useState<any>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validação básica
    const emailValidation = validateEmailForLogin(email);
    const passwordValidation = validatePasswordForLogin(password);
    
    if (!emailValidation.isValid) {
      setMessage(`❌ ${emailValidation.error}`);
      return;
    }
    
    if (!passwordValidation.isValid) {
      setMessage(`❌ ${passwordValidation.error}`);
      return;
    }
    
    setLoading(true);
    setMessage('Tentando fazer login...');
    
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      
      if (error) {
        setMessage(`❌ Erro no login: ${error.message}`);
      } else {
        setMessage('✅ Login realizado com sucesso!');
        setUser(data.user);
      }
    } catch (err) {
      setMessage(`❌ Erro inesperado: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await supabase.auth.signOut();
      setMessage('✅ Logout realizado');
      setUser(null);
    } catch (err) {
      setMessage(`❌ Erro no logout: ${err}`);
    } finally {
      setLoading(false);
    }
  };

  const checkUser = async () => {
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      
      if (error) {
        setMessage(`❌ Erro ao verificar usuário: ${error.message}`);
      } else if (user) {
        setMessage(`✅ Usuário logado: ${user.email}`);
        setUser(user);
      } else {
        setMessage('ℹ️ Nenhum usuário logado');
        setUser(null);
      }
    } catch (err) {
      setMessage(`❌ Erro inesperado: ${err}`);
    }
  };

  return (
    <div style={{ padding: '20px', maxWidth: '500px', margin: '0 auto' }}>
      <h2>Teste de Autenticação</h2>
      
      <div style={{ marginBottom: '20px', padding: '10px', backgroundColor: '#f5f5f5' }}>
        <strong>Status:</strong> {message}
      </div>
      
      {user ? (
        <div>
          <h3>Usuário Logado:</h3>
          <p><strong>Email:</strong> {user.email}</p>
          <p><strong>ID:</strong> {user.id}</p>
          <p><strong>Criado em:</strong> {new Date(user.created_at).toLocaleString()}</p>
          <div style={{ marginTop: '20px' }}>
            <button onClick={handleLogout} disabled={loading} style={{ marginRight: '10px' }}>
              {loading ? 'Saindo...' : 'Logout'}
            </button>
            <button 
              onClick={() => {
                console.log("🔍 TestAuth: Botão dashboard clicado");
                onDashboardAccess?.();
              }}
              style={{ 
                backgroundColor: '#e6a57e', 
                color: 'white', 
                border: 'none', 
                padding: '8px 16px',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Acessar Dashboard
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: '15px' }}>
            <label htmlFor="email">Email:</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '5px' }}
              placeholder="seu@email.com"
              required
            />
          </div>
          
          <div style={{ marginBottom: '15px' }}>
            <label htmlFor="password">Senha:</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: '100%', padding: '8px', marginTop: '5px' }}
              placeholder="Sua senha"
              required
            />
          </div>
          
          <button 
            type="submit" 
            disabled={loading}
            style={{ 
              padding: '10px 20px', 
              backgroundColor: '#007bff', 
              color: 'white', 
              border: 'none',
              cursor: loading ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Entrando...' : 'Login'}
          </button>
        </form>
      )}
      
      <div style={{ marginTop: '20px' }}>
        <button onClick={checkUser} style={{ marginRight: '10px' }}>
          Verificar Usuário
        </button>
      </div>
    </div>
  );
};
