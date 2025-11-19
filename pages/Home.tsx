
import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AnimeCard } from '../components/AnimeCard';
import { anfireService } from '../services/anfireService';
import { Anime } from '../types';
import { Loader2, Globe, Zap } from 'lucide-react';

export const Home: React.FC = () => {
  const [animes, setAnimes] = useState<Anime[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'crunchyroll'>('all');
  
  const [searchParams] = useSearchParams();
  const search = searchParams.get('q') || '';

  useEffect(() => {
    const loadData = async () => {
        setLoading(true);
        try {
            let data: Anime[] = [];
            
            if (search) {
                data = await anfireService.getAll(search);
                // Reseta a tab visualmente se o usuário pesquisar
                if (activeTab !== 'all') setActiveTab('all');
            } else {
                if (activeTab === 'crunchyroll') {
                    data = await anfireService.getCrunchyrollCatalog();
                } else {
                    data = await anfireService.getAll();
                }
            }
            setAnimes(data);
        } catch (error) {
            console.error("Falha ao buscar animes", error);
        } finally {
            setLoading(false);
        }
    };
    loadData();
  }, [search, activeTab]); // Recarrega quando busca OU aba muda

  return (
    <main className="p-6 max-w-7xl mx-auto min-h-screen">
      <header className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
            <h1 className="text-4xl font-extrabold text-white mb-2 tracking-tight">
                {activeTab === 'crunchyroll' ? 'Coleção Crunchyroll' : 'Catálogo Completo'}
            </h1>
            <p className="text-zinc-400 text-lg">
                {activeTab === 'crunchyroll' 
                    ? 'Os animes mais populares licenciados pela gigante laranja.' 
                    : 'Os melhores animes da Level 1 diretamente para você.'}
            </p>
        </div>
        
        {/* Filtros de Aba */}
        {!search && (
            <div className="flex gap-2 bg-zinc-900 p-1 rounded-lg border border-zinc-800 self-start md:self-end">
                <button 
                    onClick={() => setActiveTab('all')}
                    className={`px-4 py-2 rounded-md text-sm font-bold flex items-center gap-2 transition ${activeTab === 'all' ? 'bg-blue-600 text-white shadow-lg' : 'text-zinc-400 hover:text-white'}`}
                >
                    <Globe size={16} /> Geral
                </button>
                <button 
                    onClick={() => setActiveTab('crunchyroll')}
                    className={`px-4 py-2 rounded-md text-sm font-bold flex items-center gap-2 transition ${activeTab === 'crunchyroll' ? 'bg-[#f47521] text-white shadow-lg' : 'text-zinc-400 hover:text-[#f47521]'}`}
                >
                    <Zap size={16} /> Crunchyroll
                </button>
            </div>
        )}

        {search && (
            <div className="text-zinc-500 text-sm font-medium animate-fade-in self-end pb-2">
                Exibindo resultados para: <span className="text-blue-400">"{search}"</span>
            </div>
        )}
      </header>

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-zinc-500">
            <Loader2 className="animate-spin mb-4 text-blue-500" size={32} />
            <p>Carregando animes...</p>
        </div>
      ) : animes.length === 0 ? (
        <div className="text-center py-20 bg-zinc-900/50 rounded-xl border border-zinc-800 border-dashed">
            <p className="text-zinc-400 text-xl font-medium mb-2">Nenhum anime encontrado.</p>
            <p className="text-zinc-600">Tente buscar por outro título ou categoria.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
            {animes.map(anime => (
            <AnimeCard key={anime.id} anime={anime} />
            ))}
        </div>
      )}
    </main>
  );
};
