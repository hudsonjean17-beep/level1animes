import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getAnimeRecommendations } from '../services/geminiService';
import { Sparkles, Search, Loader2, AlertCircle, ChevronLeft, ChevronRight, PlayCircle } from 'lucide-react';

interface Recommendation {
  title: string;
  reason: string;
  genre: string;
}

export const AiRecommendations: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  
  // Estado para armazenar os dados estruturados
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  // Estado para controle do carrossel
  const [currentIndex, setCurrentIndex] = useState(0);
  // Fallback para erro de parse
  const [rawResult, setRawResult] = useState<string | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setRecommendations([]);
    setRawResult(null);
    setCurrentIndex(0);
    
    const responseText = await getAnimeRecommendations(query);

    try {
        const parsed = JSON.parse(responseText);
        if (Array.isArray(parsed) && parsed.length > 0) {
            setRecommendations(parsed);
        } else {
            setRawResult(responseText);
        }
    } catch (e) {
        // Se falhar o parse do JSON, mostra como texto normal
        console.warn("Falha ao parsear JSON da IA:", e);
        setRawResult(responseText);
    }

    setLoading(false);
  };

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev === recommendations.length - 1 ? 0 : prev + 1));
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev === 0 ? recommendations.length - 1 : prev - 1));
  };

  const searchInCatalog = (title: string) => {
    navigate(`/?q=${encodeURIComponent(title)}`);
  };

  return (
    <main className="max-w-5xl mx-auto p-6 min-h-screen flex flex-col">
        <div className="text-center mb-10 mt-6">
            <div className="inline-block p-3 bg-gradient-to-br from-blue-500/20 to-purple-500/20 rounded-full mb-4 border border-blue-500/30">
                <Sparkles className="text-blue-400 w-8 h-8" />
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-white mb-4 bg-clip-text text-transparent bg-gradient-to-r from-white to-zinc-400">
                IA Recomenda
            </h1>
            <p className="text-zinc-400 text-lg max-w-xl mx-auto">
                Descubra seu próximo anime favorito com o poder do Google Gemini.
            </p>
        </div>

        {/* Barra de Busca */}
        <div className="bg-zinc-900 p-6 rounded-2xl border border-zinc-800 shadow-2xl mb-12 relative z-10">
            <label className="block text-sm font-medium text-zinc-300 mb-2">
                O que você gosta de assistir?
            </label>
            <div className="flex gap-3 flex-col sm:flex-row">
                <input
                    type="text"
                    placeholder="Ex: Solo Leveling, animes de luta, romance escolar..."
                    className="flex-1 bg-zinc-950 border border-zinc-700 text-white px-4 py-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 transition"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                />
                <button
                    onClick={handleSearch}
                    disabled={loading || !query}
                    className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-3 rounded-xl font-semibold transition flex items-center justify-center gap-2"
                >
                    {loading ? <Loader2 className="animate-spin" /> : <Search size={20} />}
                    <span>Buscar</span>
                </button>
            </div>
            <p className="text-xs text-zinc-500 mt-3 flex items-center gap-1">
                <AlertCircle size={12} />
                Powered by Gemini 2.5 Flash
            </p>
        </div>

        {/* Área de Resultados */}
        {loading && (
            <div className="flex flex-col items-center justify-center py-20 animate-pulse">
                <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-zinc-400 text-lg">Analisando suas preferências...</p>
            </div>
        )}

        {!loading && recommendations.length > 0 && (
            <div className="relative w-full max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-700">
                <h3 className="text-center text-2xl font-bold text-white mb-8">
                    Encontramos <span className="text-blue-400">{recommendations.length} sugestões</span> para você
                </h3>

                {/* Carrossel Container */}
                <div className="relative bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl shadow-blue-900/10 min-h-[500px] flex flex-col transition-all duration-500">
                    
                    {/* Conteúdo do Slide (Key força re-render na troca) */}
                    <div key={currentIndex} className="flex-1 p-8 md:p-12 flex flex-col items-center justify-center text-center relative z-10 animate-[fadeIn_0.5s_ease-out]">
                        
                        {/* Badge de Gênero */}
                        <div className="mb-6">
                             <span className="inline-block px-4 py-1 bg-zinc-800 text-blue-400 rounded-full text-sm font-bold border border-zinc-700 uppercase tracking-wider shadow-lg">
                                {recommendations[currentIndex].genre}
                            </span>
                        </div>

                        {/* Título */}
                        <h2 className="text-3xl md:text-5xl font-extrabold text-white mb-6 leading-tight">
                            {recommendations[currentIndex].title}
                        </h2>

                        {/* Motivo */}
                        <div className="bg-zinc-950/50 p-6 rounded-xl border border-zinc-800/50 mb-8 w-full max-w-2xl">
                            <p className="text-zinc-300 text-lg italic leading-relaxed">
                                "{recommendations[currentIndex].reason}"
                            </p>
                        </div>

                        {/* Ação */}
                        <button 
                            onClick={() => searchInCatalog(recommendations[currentIndex].title)}
                            className="group flex items-center gap-2 bg-white text-black hover:bg-blue-500 hover:text-white px-8 py-3 rounded-full font-bold transition-all transform hover:scale-105 shadow-lg"
                        >
                            <PlayCircle size={20} className="group-hover:animate-pulse" />
                            Procurar no Catálogo
                        </button>
                    </div>

                    {/* Fundo Decorativo */}
                    <div className="absolute inset-0 bg-gradient-to-b from-blue-600/5 to-transparent pointer-events-none"></div>
                    <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-blue-500 to-transparent opacity-50"></div>

                    {/* Botão Anterior */}
                    <div className="absolute inset-y-0 left-0 flex items-center pl-4 z-20">
                        <button 
                            onClick={prevSlide}
                            className="p-3 rounded-full bg-black/40 text-white hover:bg-blue-600 hover:scale-110 backdrop-blur-sm transition border border-white/10 shadow-lg"
                            aria-label="Anterior"
                        >
                            <ChevronLeft size={32} />
                        </button>
                    </div>

                    {/* Botão Próximo */}
                    <div className="absolute inset-y-0 right-0 flex items-center pr-4 z-20">
                        <button 
                            onClick={nextSlide}
                            className="p-3 rounded-full bg-black/40 text-white hover:bg-blue-600 hover:scale-110 backdrop-blur-sm transition border border-white/10 shadow-lg"
                            aria-label="Próximo"
                        >
                            <ChevronRight size={32} />
                        </button>
                    </div>

                    {/* Indicadores (Bolinhas) */}
                    <div className="absolute bottom-6 left-0 right-0 flex justify-center gap-3 z-20">
                        {recommendations.map((_, idx) => (
                            <button
                                key={idx}
                                onClick={() => setCurrentIndex(idx)}
                                className={`h-2 rounded-full transition-all duration-300 ${
                                    idx === currentIndex 
                                        ? 'bg-blue-500 w-8 shadow-[0_0_10px_rgba(59,130,246,0.8)]' 
                                        : 'bg-zinc-700 w-2 hover:bg-zinc-500'
                                }`}
                                aria-label={`Ir para slide ${idx + 1}`}
                            />
                        ))}
                    </div>
                </div>
                
                <p className="text-center text-zinc-500 text-sm mt-4">
                    Use as setas para navegar entre as sugestões
                </p>
            </div>
        )}

        {/* Fallback para texto puro se o JSON falhar */}
        {!loading && rawResult && (
             <div className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-8 animate-fade-in mt-8">
                <h3 className="text-xl font-bold text-white mb-6 flex items-center gap-2 border-b border-zinc-800 pb-4">
                    <Sparkles className="text-yellow-400" size={20} />
                    Resultado da IA
                </h3>
                <div className="prose prose-invert max-w-none">
                    <pre className="whitespace-pre-wrap font-sans text-zinc-300 text-lg leading-relaxed">
                        {rawResult}
                    </pre>
                </div>
            </div>
        )}
    </main>
  );
};