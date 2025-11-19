const BASE_URL = 'https://api.jikan.moe/v4';

export interface JikanAnime {
  mal_id: number;
  title: string;
  title_english: string;
  images: {
    jpg: {
      image_url: string;
      large_image_url: string;
    };
    webp: {
      image_url: string;
      large_image_url: string;
    };
  };
  trailer: {
    embed_url: string;
    url: string;
  };
  synopsis: string;
  episodes: number | null;
  score: number | null;
  genres: { mal_id: number; type: string; name: string }[];
  status: string;
}

interface JikanResponse<T> {
  data: T;
  pagination?: {
    last_visible_page: number;
    has_next_page: boolean;
  };
}

export const animeApi = {
  /**
   * Fetches the top animes from Jikan API (sorted by popularity).
   */
  getTopAnime: async (): Promise<JikanAnime[]> => {
    try {
      const response = await fetch(`${BASE_URL}/top/anime?filter=bypopularity&limit=25`);
      
      if (!response.ok) {
        throw new Error(`Jikan API Error: ${response.statusText}`);
      }

      const json: JikanResponse<JikanAnime[]> = await response.json();
      return json.data || [];
    } catch (error) {
      console.error('Error fetching top anime from Jikan:', error);
      return [];
    }
  },

  /**
   * Searches for animes based on a query string.
   */
  searchAnime: async (query: string): Promise<JikanAnime[]> => {
    try {
      const response = await fetch(`${BASE_URL}/anime?q=${encodeURIComponent(query)}&sfw`);

      if (!response.ok) {
        throw new Error(`Jikan API Error: ${response.statusText}`);
      }

      const json: JikanResponse<JikanAnime[]> = await response.json();
      return json.data || [];
    } catch (error) {
      console.error('Error searching anime on Jikan:', error);
      return [];
    }
  },

  /**
   * Fetches specific anime details by ID.
   */
  getAnimeById: async (id: number): Promise<JikanAnime | null> => {
    try {
      const response = await fetch(`${BASE_URL}/anime/${id}`);

      if (!response.ok) {
        throw new Error(`Jikan API Error: ${response.statusText}`);
      }

      const json: JikanResponse<JikanAnime> = await response.json();
      return json.data || null;
    } catch (error) {
      console.error(`Error fetching anime details for ID ${id}:`, error);
      return null;
    }
  }
};
