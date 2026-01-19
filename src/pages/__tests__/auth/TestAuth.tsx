import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@lib/supabase';
import { validateEmailForLogin, validatePasswordForLogin } from '@utils/validation';
import { useAuthNavigation } from '@hooks/auth/use-auth-navigation';

export const TestAuth: React.FC = () => {
  const navigate = useNavigate();
  const { navigateToProfile } = useAuthNavigation();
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


  return (
    <div className="auth-modal-content">
      <h2 className="auth-modal-title">Entrar</h2>
      
      {message && (
        <div className={`auth-status-message ${message.includes('✅') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}
      
      {user ? (
        <div className="auth-user-info">
          <h3 className="auth-user-title">Usuário Logado</h3>
          <div className="auth-user-details">
            <p><strong>Email:</strong> {user.email}</p>
            <p><strong>ID:</strong> {user.id}</p>
            <p><strong>Criado em:</strong> {new Date(user.created_at).toLocaleString()}</p>
          </div>
          <div className="auth-actions">
            <button 
              onClick={handleLogout} 
              disabled={loading}
              className="auth-btn auth-btn-secondary"
            >
              {loading ? 'Saindo...' : 'Sair'}
            </button>
            <button 
              onClick={() => {
                console.log("🔍 TestAuth: Botão dashboard clicado");
                navigateToProfile();
              }}
              className="auth-btn auth-btn-primary"
            >
              Acessar Dashboard
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleLogin} className="auth-form">
          <div className="auth-input-group">
            <label htmlFor="email" className="auth-label">Email</label>
            <input
              type="email"
              id="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="auth-input"
              placeholder="seu@email.com"
              required
            />
          </div>
          
          <div className="auth-input-group">
            <label htmlFor="password" className="auth-label">Senha</label>
            <input
              type="password"
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-input"
              placeholder="Sua senha"
              required
            />
          </div>
          
          <button 
            type="submit" 
            disabled={loading}
            className="auth-btn auth-btn-primary auth-btn-submit"
          >
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
          
          <div className="auth-divider">
            <span>ou</span>
          </div>
          
          <button 
            type="button"
            onClick={() => navigate('/user/signup')}
            className="auth-btn auth-btn-secondary"
          >
            Criar Conta de Usuário
          </button>
          
          <button 
            type="button"
            onClick={() => navigate('/seller/signup')}
            className="auth-btn auth-btn-outline"
          >
            Cadastrar como Vendedor
          </button>
        </form>
      )}
    </div>
  );
};
