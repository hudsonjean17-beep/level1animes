import React from 'react';

interface VideoPlayerProps {
  src: string;
  poster?: string;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({ src, poster }) => {
  if (!src) {
    return (
      <div className="w-full aspect-video bg-black flex items-center justify-center text-zinc-500 border border-zinc-800 rounded-xl">
        <p>Video indisponível</p>
      </div>
    );
  }

  // Lógica para Google Drive
  // Transforma links de visualização padrão em links de embed (preview)
  let finalSrc = src;
  const isGoogleDrive = src.includes('drive.google.com');
  
  if (isGoogleDrive) {
      // Se tiver /view, troca por /preview
      finalSrc = src.replace(/\/view.*/, '/preview');
      // Se não tiver nenhum dos dois, adiciona /preview no final
      if (!finalSrc.includes('/preview')) {
          finalSrc = `${finalSrc}/preview`;
      }
  }

  // Lógica de detecção de tipo de vídeo
  const isDirectFile = finalSrc.toLowerCase().includes('.mp4') || finalSrc.toLowerCase().includes('.m3u8') || finalSrc.toLowerCase().includes('.webm');
  const isIframe = isGoogleDrive || finalSrc.includes('youtube.com') || finalSrc.includes('youtu.be') || !isDirectFile;

  return (
    <div className="relative w-full rounded-xl overflow-hidden bg-black aspect-video shadow-2xl shadow-black/50 border border-zinc-800 group">
      {isIframe ? (
        <iframe
          className="w-full h-full"
          src={finalSrc}
          title="Video Player"
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="origin" // Importante para alguns players de anime
        ></iframe>
      ) : (
        <video
          controls
          className="w-full h-full"
          poster={poster}
          src={finalSrc}
          preload="metadata"
          playsInline
        >
          Your browser does not support the video tag.
        </video>
      )}
    </div>
  );
};