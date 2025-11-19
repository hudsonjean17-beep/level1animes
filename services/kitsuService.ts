const BASE_URL = 'https://kitsu.io/api/edge';

export interface KitsuAnimeAttributes {
  slug: string;
  synopsis: string;
  canonicalTitle: string;
  titles: {
    en?: string;
    en_jp?: string;
    ja_jp?: string;
  };
  averageRating: string;
  startDate: string;
  endDate: string;
  posterImage: {
    tiny: string;
    large: string;
    small: string;
    medium: string;
    original: string;
  } | null;
  coverImage: {
    tiny: string;
    large: string;
    small: string;
    original: string;
  } | null;
  youtubeVideoId: string;
  episodeCount: number;
  status: string;
  subtype: string;
}

export interface KitsuAnimeData {
  id: string;
  type: string;
  attributes: KitsuAnimeAttributes;
}

interface KitsuResponse<T> {
  data: T;
  meta?: {
    count: number;
  };
  links?: {
    first: string;
    next?: string;
    last: string;
  };
}

export const kitsuService = {
  /**
   * Busca animes que estão em tendência (Trending) na plataforma Kitsu.
   */
  getTrending: async (): Promise<KitsuAnimeData[]> => {
    try {
      const response = await fetch(`${BASE_URL}/trending/anime`);
      
      if (!response.ok) {
        throw new Error(`Kitsu API Error: ${response.statusText}`);
      }

      const json: KitsuResponse<KitsuAnimeData[]> = await response.json();
      return json.data || [];
    } catch (error) {
      console.error('Erro ao buscar trending animes no Kitsu:', error);
      return [];
    }
  },

  /**
   * Pesquisa animes por texto.
   */
  searchAnime: async (query: string): Promise<KitsuAnimeData[]> => {
    try {
      const response = await fetch(`${BASE_URL}/anime?filter[text]=${encodeURIComponent(query)}`);

      if (!response.ok) {
        throw new Error(`Kitsu API Error: ${response.statusText}`);
      }

      const json: KitsuResponse<KitsuAnimeData[]> = await response.json();
      return json.data || [];
    } catch (error) {
      console.error('Erro ao pesquisar animes no Kitsu:', error);
      return [];
    }
  },

  /**
   * Busca detalhes de um anime específico pelo ID do Kitsu.
   */
  getAnimeById: async (id: string): Promise<KitsuAnimeData | null> => {
    try {
      const response = await fetch(`${BASE_URL}/anime/${id}`);

      if (!response.ok) {
        throw new Error(`Kitsu API Error: ${response.statusText}`);
      }

      const json: KitsuResponse<KitsuAnimeData> = await response.json();
      return json.data || null;
    } catch (error) {
      console.error(`Erro ao buscar anime ${id} no Kitsu:`, error);
      return null;
    }
  },

  /**
   * Busca os animes mais populares (ordenados por contagem de usuários).
   */
  getMostPopular: async (limit = 20): Promise<KitsuAnimeData[]> => {
    try {
      const response = await fetch(`${BASE_URL}/anime?page[limit]=${limit}&sort=-userCount`);

      if (!response.ok) {
        throw new Error(`Kitsu API Error: ${response.statusText}`);
      }

      const json: KitsuResponse<KitsuAnimeData[]> = await response.json();
      return json.data || [];
    } catch (error) {
      console.error('Erro ao buscar animes populares no Kitsu:', error);
      return [];
    }
  }
};
