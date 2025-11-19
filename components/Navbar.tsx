import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { LayoutDashboard, LogOut, Home, Sparkles, Search } from 'lucide-react';
import { storageService } from '../services/storageService';

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAuth = storageService.isLoggedIn();
  
  // Local state to control input for immediate UI feedback and to persist during navigation
  const [inputValue, setInputValue] = useState(searchParams.get('q') || '');

  // Sync local state with URL params (in case URL changes externally or via navigation)
  useEffect(() => {
    setInputValue(searchParams.get('q') || '');
  }, [searchParams]);

  const handleLogout = () => {
    storageService.logout();
    navigate('/');
  };

  const handleSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);

    if (location.pathname === '/') {
      // If on home page, update URL params directly
      setSearchParams(prev => {
        if (value) prev.set('q', value);
        else prev.delete('q');
        return prev;
      }, { replace: true });
    } else {
      // If elsewhere, navigate to home with query
      navigate(`/?q=${encodeURIComponent(value)}`);
    }
  };

  return (
    <nav className="bg-zinc-900 border-b border-zinc-800 sticky top-0 z-50 shadow-lg shadow-black/20">
      <div className="max-w-7xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between gap-4">
            {/* Logo */}
            <Link to="/" className="text-2xl font-extrabold tracking-tighter flex items-center gap-1 shrink-0">
              <span className="text-blue-600">Level</span>
              <span className="text-white">1</span>
              <span className="text-zinc-400 font-light ml-1">Animes</span>
            </Link>

            {/* Desktop Search Bar */}
            <div className="hidden md:block flex-1 max-w-md mx-6">
                <div className="relative group">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-blue-500 transition" size={18} />
                    <input 
                        type="text" 
                        placeholder="Buscar animes..." 
                        value={inputValue}
                        onChange={handleSearch}
                        className="w-full bg-zinc-950 border border-zinc-800 text-zinc-200 pl-10 pr-4 py-2 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition text-sm"
                    />
                </div>
            </div>

            {/* Navigation Links */}
            <div className="flex items-center gap-6 shrink-0">
                <Link to="/" className="text-zinc-400 hover:text-white transition flex items-center gap-2 text-sm font-medium">
                    <Home size={18} />
                    <span className="hidden lg:inline">Início</span>
                </Link>
                <Link to="/ai" className="text-zinc-400 hover:text-blue-400 transition flex items-center gap-2 text-sm font-medium">
                    <Sparkles size={18} />
                    <span className="hidden lg:inline">IA Recomenda</span>
                </Link>
              
              {isAuth ? (
                <>
                  <Link to="/admin/dashboard" className="text-zinc-400 hover:text-white transition flex items-center gap-2 text-sm font-medium">
                    <LayoutDashboard size={18} />
                    <span className="hidden lg:inline">Painel</span>
                  </Link>
                  <button onClick={handleLogout} className="text-red-400 hover:text-red-300 transition flex items-center gap-2 text-sm font-medium">
                    <LogOut size={18} />
                  </button>
                </>
              ) : (
                <Link to="/admin/login" className="bg-zinc-800 hover:bg-zinc-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition border border-zinc-700">
                  Admin
                </Link>
              )}
            </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden mt-4">
             <div className="relative group">
                 <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 group-focus-within:text-blue-500 transition" size={18} />
                 <input 
                    type="text" 
                    placeholder="Buscar animes..." 
                    value={inputValue}
                    onChange={handleSearch}
                    className="w-full bg-zinc-950 border border-zinc-800 text-zinc-200 pl-10 pr-4 py-2 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition text-sm"
                />
             </div>
        </div>
      </div>
    </nav>
  );
};