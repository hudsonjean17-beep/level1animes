
export interface Episode {
  id: string;
  number: number;
  title: string;
  url: string;
}

export interface Anime {
  id: number;
  titulo: string;
  descricao: string;
  imagem: string;
  slug: string;
  episodios: number; // Quantidade total
  categoria: string;
  video: string; // Trailer ou episódio 1 padrão
  providerId?: string;
  episodiosList?: Episode[]; // Lista detalhada
  
  // Metadados adicionais (AniList)
  averageScore?: number;
  popularity?: number;
  status?: string;
  ano?: number;
  format?: string;
}

export interface AnimeRecommendation {
  title: string;
  reason: string;
}

export enum AuthStatus {
  LOGGED_OUT,
  LOGGED_IN
}
