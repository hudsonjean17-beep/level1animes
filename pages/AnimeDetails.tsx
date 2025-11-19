
import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { anfireService } from '../services/anfireService';
import { Anime, Episode } from '../types';
import { VideoPlayer } from '../components/VideoPlayer';
import { ArrowLeft, Tag, Layers, PlayCircle, Loader2, ListVideo, Youtube, AlertTriangle, RefreshCw, Star, Users, Calendar, Activity } from 'lucide-react';

export const AnimeDetails: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [anime, setAnime] = useState<Anime | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Estado do Player
  const [currentUrl, setCurrentUrl] = useState<string>('');
  const [currentEpisodeNum, setCurrentEpisodeNum] = useState<number | null>(null);
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [videoError, setVideoError] = useState(false);

  useEffect(() => {
    const loadAnime = async () => {
        if (slug) {
            const data = await anfireService.getAnimeDetails(slug);
            setAnime(data || null);
        }
        setLoading(false);
    };
    loadAnime();
  }, [slug]);

  const handleEpisodeChange = async (ep: Episode) => {
      setLoadingVideo(true);
      setVideoError(false);
      setCurrentEpisodeNum(ep.number);
      setCurrentUrl('');
      
      window.scrollTo({ top: 0, behavior: 'smooth' });

      try {
        const streamUrl = await anfireService.getStreamLink(ep.id);
        if (!streamUrl) throw new Error("Link vazio");
        setCurrentUrl(streamUrl);
      } catch (e) {
        console.error("Erro ao carregar episódio:", e);
        setVideoError(true);
      } finally {
        setLoadingVideo(false);
      }
  };

  if (loading) return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-950">
          <div className="text-center">
            <Loader2 className="animate-spin text-blue-500 mx-auto mb-4" size={40} />
            <p className="text-zinc-400 animate-pulse">Carregando informações do anime...</p>
          </div>
      </div>
  );

  if (!anime) return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <AlertTriangle className="text-red-500 mb-4" size={48} />
        <h2 className="text-2xl font-bold text-white mb-2">Anime não encontrado</h2>
        <p className="text-zinc-500 mb-6">Não conseguimos localizar este anime nos nossos servidores.</p>
        <Link to="/" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition">
            Voltar para o Catálogo
        </Link>
    </div>
  );

  // Helpers de formatação
  const formatScore = (score?: number) => score ? `${score}%` : 'N/A';
  const formatStatus = (status?: string) => {
      if (!status) return 'Desconhecido';
      switch(status) {
          case 'FINISHED': return 'Finalizado';
          case 'RELEASING': return 'Em Lançamento';
          case 'NOT_YET_RELEASED': return 'Brevemente';
          case 'CANCELLED': return 'Cancelado';
          default: return status;
      }
  };

  return (
    <main className="min-h-screen pb-20 bg-zinc-950">
        {/* Efeito de Fundo */}
        <div className="fixed inset-0 z-0 opacity-20 pointer-events-none">
             <img src={anime.imagem} className="w-full h-full object-cover blur-3xl" alt="" />
             <div className="absolute inset-0 bg-black/50"></div>
        </div>

        <div className="relative z-10 max-w-7xl mx-auto p-6">
            <Link to="/" className="inline-flex items-center gap-2 text-zinc-400 hover:text-white mb-6 transition group">
                <ArrowLeft size={20} className="group-hover:-translate-x-1 transition" />
                Voltar ao Catálogo
            </Link>

            <div className="grid lg:grid-cols-3 gap-8">
                {/* Conteúdo Principal (Player + Info) */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Player Area */}
                    <div className="bg-black rounded-xl overflow-hidden shadow-2xl shadow-black/80 border border-zinc-800 relative min-h-[200px] aspect-video">
                        {loadingVideo ? (
                            <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-900 text-white">
                                <Loader2 className="animate-spin text-blue-500 mb-4" size={48} />
                                <p className="font-medium">Buscando link do vídeo...</p>
                                <p className="text-xs text-zinc-500 mt-2">Conectando aos servidores de streaming...</p>
                            </div>
                        ) : videoError ? (
                             <div className="w-full h-full flex flex-col items-center justify-center bg-zinc-900 text-white p-6 text-center">
                                <AlertTriangle className="text-red-500 mb-4" size={48} />
                                <p className="font-bold text-lg mb-2">Vídeo Indisponível</p>
                                <p className="text-zinc-400 text-sm mb-4 max-w-md">
                                    Não foi possível carregar este episódio no momento. Os servidores externos podem estar instáveis.
                                </p>
                                {currentEpisodeNum && (
                                    <button 
                                        onClick={() => handleEpisodeChange({ id: '', number: currentEpisodeNum, title: '', url: '' } as any)}
                                        className="hidden"
                                    >
                                    </button>
                                )}
                                <p className="text-xs text-zinc-600">Tente selecionar outro episódio ou recarregar a página.</p>
                            </div>
                        ) : (
                            <VideoPlayer src={currentUrl} poster={anime.imagem} />
                        )}

                        <div className="p-4 bg-zinc-900 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex items-center gap-3 text-white font-semibold">
                                {currentEpisodeNum ? (
                                    <>
                                        <span className="bg-blue-600 text-xs px-2 py-1 rounded">Tocando</span>
                                        <span>Episódio {currentEpisodeNum}</span>
                                    </>
                                ) : (
                                    <span className="text-zinc-400 flex items-center gap-2">
                                        <PlayCircle size={18} />
                                        Selecione um episódio para assistir
                                    </span>
                                )}
                            </div>
                            <span className="text-xs text-zinc-500 uppercase tracking-wider border border-zinc-700 px-2 py-1 rounded">
                                Servidor: GogoAnime
                            </span>
                        </div>
                    </div>
                    
                    {/* Info do Anime */}
                    <div>
                        <h1 className="text-3xl md:text-4xl font-extrabold text-white mb-3 leading-tight">{anime.titulo}</h1>
                        <div className="flex flex-wrap gap-3 text-sm text-zinc-400 mb-6">
                            <span className="flex items-center gap-1 bg-zinc-800/80 px-3 py-1.5 rounded-full border border-zinc-700 text-white">
                                <Tag size={14} className="text-blue-400" /> {anime.categoria}
                            </span>
                            <span className="flex items-center gap-1 bg-zinc-800/80 px-3 py-1.5 rounded-full border border-zinc-700 text-white">
                                <Layers size={14} className="text-blue-400" /> {anime.episodios ? `${anime.episodios} Eps` : 'Em lançamento'}
                            </span>
                        </div>

                        {/* Grid de Estatísticas Adicionais */}
                        {(anime.averageScore || anime.popularity || anime.status || anime.ano) && (
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                                <div className="bg-zinc-900/50 p-3 rounded-lg border border-zinc-800 flex flex-col items-center justify-center text-center">
                                    <Star size={20} className="text-yellow-500 mb-1" />
                                    <span className="text-white font-bold text-lg">{formatScore(anime.averageScore)}</span>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider">Score</span>
                                </div>
                                <div className="bg-zinc-900/50 p-3 rounded-lg border border-zinc-800 flex flex-col items-center justify-center text-center">
                                    <Users size={20} className="text-green-500 mb-1" />
                                    <span className="text-white font-bold text-lg">{anime.popularity?.toLocaleString() || 'N/A'}</span>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider">Popularidade</span>
                                </div>
                                <div className="bg-zinc-900/50 p-3 rounded-lg border border-zinc-800 flex flex-col items-center justify-center text-center">
                                    <Activity size={20} className="text-blue-500 mb-1" />
                                    <span className="text-white font-bold text-sm mt-1">{formatStatus(anime.status)}</span>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider mt-1">Status</span>
                                </div>
                                <div className="bg-zinc-900/50 p-3 rounded-lg border border-zinc-800 flex flex-col items-center justify-center text-center">
                                    <Calendar size={20} className="text-purple-500 mb-1" />
                                    <span className="text-white font-bold text-lg">{anime.ano || 'N/A'}</span>
                                    <span className="text-[10px] text-zinc-500 uppercase tracking-wider">Ano</span>
                                </div>
                            </div>
                        )}
                        
                        <div className="bg-zinc-900/80 backdrop-blur-sm p-6 rounded-xl border border-zinc-800">
                            <h3 className="text-lg font-bold text-white mb-3 border-l-4 border-blue-600 pl-3">Sinopse</h3>
                            <p className="text-zinc-300 leading-relaxed text-base whitespace-pre-line">
                                {anime.descricao}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Barra Lateral (Lista de Episódios) */}
                <div className="space-y-6">
                    {/* Lista de Episódios */}
                    <div className="bg-zinc-900/90 backdrop-blur rounded-xl border border-zinc-800 overflow-hidden shadow-xl flex flex-col h-[600px]">
                         <div className="p-4 border-b border-zinc-800 bg-zinc-800/50 flex items-center justify-between sticky top-0 z-10">
                             <div className="flex items-center gap-2">
                                <ListVideo className="text-blue-500" size={20} />
                                <h3 className="font-bold text-white">Episódios</h3>
                             </div>
                             <span className="text-xs bg-zinc-950 px-2 py-1 rounded text-zinc-400">
                                {anime.episodiosList?.length || 0} Disponíveis
                             </span>
                         </div>
                         
                         <div className="overflow-y-auto p-3 custom-scrollbar flex-1">
                            {anime.episodiosList && anime.episodiosList.length > 0 ? (
                                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-3 gap-2">
                                    {anime.episodiosList.map((ep) => (
                                        <button
                                            key={ep.id}
                                            onClick={() => handleEpisodeChange(ep)}
                                            className={`
                                                relative flex flex-col items-center justify-center p-3 rounded-lg transition-all duration-200 border group
                                                ${currentEpisodeNum === ep.number 
                                                    ? 'bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-900/50 scale-105 z-10' 
                                                    : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-white hover:border-zinc-600'
                                                }
                                            `}
                                        >
                                            <span className="text-lg font-black tracking-tight">{ep.number}</span>
                                            <span className="text-[9px] uppercase font-bold opacity-60 mt-1">Episódio</span>
                                            {currentEpisodeNum === ep.number && (
                                                <div className="absolute inset-0 border-2 border-blue-400 rounded-lg animate-pulse pointer-events-none"></div>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            ) : (
                                <div className="h-full flex flex-col items-center justify-center text-zinc-500 p-6 text-center">
                                    <AlertTriangle size={32} className="mb-2 opacity-50" />
                                    <p>Nenhum episódio encontrado para este anime.</p>
                                </div>
                            )}
                         </div>
                    </div>

                    {/* Poster Info */}
                    <div className="hidden lg:block relative group rounded-xl overflow-hidden shadow-2xl">
                         <img 
                            src={anime.imagem} 
                            alt={anime.titulo} 
                            className="w-full object-cover transition duration-700 group-hover:scale-110"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition duration-500 flex items-end p-6">
                            <p className="text-white font-bold">{anime.titulo}</p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </main>
  );
};
