import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { storageService } from '../services/storageService';
import { Lock } from 'lucide-react';

export const AdminLogin: React.FC = () => {
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (storageService.login(pass)) {
      navigate('/admin/dashboard');
    } else {
      setError('Senha incorreta. Tente novamente.');
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center p-4">
      <div className="bg-zinc-900 p-8 rounded-2xl border border-zinc-800 shadow-2xl w-full max-w-md">
        <div className="text-center mb-8">
            <div className="inline-flex p-3 rounded-full bg-zinc-800 mb-4">
                <Lock className="text-zinc-400" size={24} />
            </div>
            <h1 className="text-2xl font-bold text-white">Acesso Restrito</h1>
            <p className="text-zinc-500 text-sm mt-2">Digite a senha de administrador.</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <input
              type="password"
              placeholder="Senha de acesso"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-700 text-white px-4 py-3 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-600 transition"
            />
          </div>
          
          {error && (
            <div className="text-red-500 text-sm text-center bg-red-500/10 p-2 rounded border border-red-500/20">
                {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-3 rounded-lg transition"
          >
            Entrar no Painel
          </button>
        </form>
      </div>
    </div>
  );
};