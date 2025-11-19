import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { PlayCircle, Heart } from 'lucide-react';
import { Anime } from '../types';
import { storageService } from '../services/storageService';

interface AnimeCardProps {
  anime: Anime;
}

export const AnimeCard: React.FC<AnimeCardProps> = ({ anime }) => {
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    setIsFavorite(storageService.isFavorite(anime.slug));
  }, [anime.slug]);

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault(); // Previne a navegação do Link
    e.stopPropagation();
    const newState = storageService.toggleFavorite(anime.slug);
    setIsFavorite(newState);
  };

  return (
    <Link to={`/anime/${anime.slug}`} className="group relative block h-full">
      <div className="bg-zinc-900 rounded-xl overflow-hidden border border-zinc-800 shadow-lg hover:scale-105 hover:shadow-blue-500/10 hover:border-blue-500/50 transition duration-300 h-full flex flex-col">
        <div className="relative aspect-[2/3] overflow-hidden">
          <img 
            src={anime.imagem} 
            alt={anime.titulo} 
            className="w-full h-full object-cover group-hover:opacity-40 transition duration-500"
            onError={(e) => {
                // Fallback image if link breaks
                (e.target as HTMLImageElement).src = "https://picsum.photos/300/450?grayscale";
            }}
          />

          {/* Tooltip / Descrição Overlay */}
          <div className="absolute inset-0 p-4 flex flex-col justify-center items-center text-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20 bg-zinc-950/80 backdrop-blur-[2px]">
             <h3 className="text-white font-bold text-sm mb-2 line-clamp-2">{anime.titulo}</h3>
             <p className="text-xs text-zinc-300 leading-relaxed overflow-y-auto max-h-full custom-scrollbar px-1">
                {anime.descricao || "Sem sinopse disponível."}
             </p>
          </div>
          
          {/* Botão de Favorito (Z-Index alto para ficar acima do tooltip) */}
          <button 
            onClick={handleFavorite}
            className="absolute top-2 right-2 z-30 p-2 rounded-full bg-black/50 backdrop-blur-sm hover:bg-black/70 transition hover:scale-110"
            title={isFavorite ? "Remover dos favoritos" : "Adicionar aos favoritos"}
          >
            <Heart 
              size={20} 
              className={`transition-colors duration-300 ${isFavorite ? 'fill-red-500 text-red-500' : 'text-white hover:text-red-400'}`} 
            />
          </button>

          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-0 transition duration-300 z-10 pointer-events-none">
             {/* O ícone de play foi removido no hover pois o texto agora ocupa o espaço, 
                 mas mantemos a estrutura se quiser reativar */}
          </div>
          
          <div className="absolute top-2 left-2 bg-black/70 text-white text-xs font-bold px-2 py-1 rounded backdrop-blur-sm z-10 pointer-events-none">
            {anime.episodios} EP
          </div>
        </div>
        <div className="p-4 flex-1 flex flex-col z-30 bg-zinc-900 relative">
          <h2 className="text-lg font-bold text-white mb-1 line-clamp-1 group-hover:text-blue-400 transition">{anime.titulo}</h2>
          <p className="text-xs text-zinc-500 uppercase font-bold tracking-wider mb-2">{anime.categoria}</p>
        </div>
      </div>
    </Link>
  );
};