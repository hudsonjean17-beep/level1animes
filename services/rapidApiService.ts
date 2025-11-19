export interface MalGenre {
  mal_id: number;
  name: string;
  count: number;
}

export interface MalAnimeDetails {
  mal_id: number;
  title: string;
  alternative_titles?: {
      en?: string;
      ja?: string;
  };
  main_picture?: {
      medium?: string;
      large?: string;
  };
  synopsis?: string;
  rank?: number;
  popularity?: number;
  score?: number;
  start_date?: string;
  end_date?: string;
  status?: string;
  genres?: { id: number; name: string }[];
  num_episodes?: number;
  rating?: string;
}

export const rapidApiService = {
  /**
   * Busca gêneros de Mangá do MyAnimeList via RapidAPI.
   */
  getMangaGenres: async (): Promise<MalGenre[]> => {
    const url = 'https://myanimelist.p.rapidapi.com/v2/manga/genres';
    const options = {
      method: 'GET',
      headers: {
        'x-rapidapi-host': 'myanimelist.p.rapidapi.com',
        'x-rapidapi-key': 'd47bf0d4a1mshfa2198754f3ea23p1828bbjsn74ca18766abe'
      }
    };

    try {
      const response = await fetch(url, options);
      
      if (!response.ok) {
        throw new Error(`RapidAPI Error: ${response.statusText}`);
      }
      
      const result = await response.json();
      return result.data || [];
    } catch (error) {
      console.error('Erro ao buscar gêneros de mangá:', error);
      return [];
    }
  },

  /**
   * Busca detalhes de um anime específico pelo ID no MyAnimeList via RapidAPI.
   */
  getAnimeById: async (id: number): Promise<MalAnimeDetails | null> => {
    const url = `https://myanimelist.p.rapidapi.com/anime/${id}`;
    const options = {
      method: 'GET',
      headers: {
        'x-rapidapi-host': 'myanimelist.p.rapidapi.com',
        'x-rapidapi-key': 'd47bf0d4a1mshfa2198754f3ea23p1828bbjsn74ca18766abe'
      }
    };

    try {
      const response = await fetch(url, options);

      if (!response.ok) {
        throw new Error(`RapidAPI Error: ${response.statusText}`);
      }

      const result = await response.json();
      return result || null;
    } catch (error) {
      console.error(`Erro ao buscar anime ${id} na RapidAPI:`, error);
      return null;
    }
  }
};