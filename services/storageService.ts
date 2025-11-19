import { Anime, Episode } from '../types';

const STORAGE_KEY = 'level1_animes_db';
const AUTH_KEY = 'level1_auth';
const FAV_KEY = 'level1_favorites';

// DADOS INICIAIS VAZIOS PARA MODO DE TESTE REAL
const INITIAL_DATA: Anime[] = [];

export const storageService = {
  getAll: (): Anime[] => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_DATA));
      return INITIAL_DATA;
    }
    return JSON.parse(stored);
  },

  getBySlug: (slug: string): Anime | undefined => {
    const animes = storageService.getAll();
    return animes.find(a => a.slug === slug);
  },

  add: (anime: Omit<Anime, 'id'>): void => {
    const animes = storageService.getAll();
    const newId = animes.length > 0 ? Math.max(...animes.map(a => a.id)) + 1 : 1;
    const newAnime = { ...anime, id: newId };
    animes.push(newAnime);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(animes));
  },

  delete: (id: number): void => {
    const animes = storageService.getAll();
    const filtered = animes.filter(a => a.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  },

  // --- GERENCIAMENTO DE EPISÓDIOS MANUAL ---

  addEpisode: (slug: string, episode: Episode): boolean => {
    const animes = storageService.getAll();
    const index = animes.findIndex(a => a.slug === slug);
    
    if (index !== -1) {
      const anime = animes[index];
      if (!anime.episodiosList) anime.episodiosList = [];
      
      // Remove duplicatas se existir o mesmo número
      anime.episodiosList = anime.episodiosList.filter(ep => ep.number !== episode.number);
      
      anime.episodiosList.push(episode);
      
      // Ordena por número
      anime.episodiosList.sort((a, b) => a.number - b.number);
      
      // Atualiza contador
      anime.episodios = anime.episodiosList.length;

      // Marca como provider manual para evitar overwrite automático
      if (anime.providerId === 'anilist' || !anime.providerId) {
          anime.providerId = 'manual-drive';
      }

      animes[index] = anime;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(animes));
      return true;
    }
    return false;
  },

  /**
   * Adiciona múltiplos episódios de uma vez.
   * Útil para colar listas de links do Drive.
   */
  bulkAddEpisodes: (slug: string, newEpisodes: Episode[]): boolean => {
    const animes = storageService.getAll();
    const index = animes.findIndex(a => a.slug === slug);

    if (index !== -1) {
      const anime = animes[index];
      if (!anime.episodiosList) anime.episodiosList = [];

      // Cria um Set dos números novos para remover antigos que colidam
      const newNumbers = new Set(newEpisodes.map(e => e.number));
      
      // Mantém os antigos que NÃO estão na lista nova
      let updatedList = anime.episodiosList.filter(ep => !newNumbers.has(ep.number));
      
      // Adiciona os novos
      updatedList = [...updatedList, ...newEpisodes];

      // Ordena
      updatedList.sort((a, b) => a.number - b.number);

      anime.episodiosList = updatedList;
      anime.episodios = updatedList.length;
      anime.providerId = 'manual-drive'; // Trava como manual

      animes[index] = anime;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(animes));
      return true;
    }
    return false;
  },

  deleteEpisode: (slug: string, episodeId: string): boolean => {
    const animes = storageService.getAll();
    const index = animes.findIndex(a => a.slug === slug);

    if (index !== -1) {
      const anime = animes[index];
      if (anime.episodiosList) {
        anime.episodiosList = anime.episodiosList.filter(ep => ep.id !== episodeId);
        anime.episodios = anime.episodiosList.length;
        animes[index] = anime;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(animes));
        return true;
      }
    }
    return false;
  },

  /**
   * Synchronizes external data into the local database.
   * Handles slug conflicts by appending suffixes if titles differ,
   * or updates existing records if titles match.
   */
  syncExternalData: (externalAnimes: Partial<Anime>[]): Anime[] => {
    let localAnimes = storageService.getAll();
    let nextId = localAnimes.length > 0 ? Math.max(...localAnimes.map(a => a.id)) + 1 : 1;
    let changesMade = false;

    externalAnimes.forEach(ext => {
      // Skip invalid entries
      if (!ext.slug || !ext.titulo) return;

      // Find if an anime with this slug already exists
      const existingIndex = localAnimes.findIndex(local => local.slug === ext.slug);

      if (existingIndex !== -1) {
        const existingAnime = localAnimes[existingIndex];

        // Check if it's strictly the same anime (by Title Comparison)
        // If titles are similar, we assume it's an UPDATE to the existing entry.
        const isSameAnime = existingAnime.titulo.trim().toLowerCase() === ext.titulo.trim().toLowerCase();

        if (isSameAnime) {
          // UPDATE: Merge external data into local data, keeping local ID and Slug
          // PROTECTION: If the anime has 'manual-drive' provider, don't overwrite episodes list with external data
          const isManual = existingAnime.providerId === 'manual-drive';
          
          localAnimes[existingIndex] = {
            ...existingAnime,
            ...ext,
            id: existingAnime.id, 
            slug: existingAnime.slug,
            episodiosList: isManual ? existingAnime.episodiosList : (ext.episodiosList || existingAnime.episodiosList),
            providerId: isManual ? 'manual-drive' : (ext.providerId || existingAnime.providerId)
          } as Anime;
          changesMade = true;
        } else {
          // CONFLICT: Same slug but different title -> New Anime -> Add Suffix
          let suffix = 1;
          let newSlug = `${ext.slug}-${suffix}`;
          
          // Check if the suffixed slug also exists
          while (localAnimes.some(a => a.slug === newSlug)) {
            suffix++;
            newSlug = `${ext.slug}-${suffix}`;
          }
          
          localAnimes.push({
            ...ext,
            id: nextId++,
            slug: newSlug
          } as Anime);
          changesMade = true;
        }
      } else {
        // NEW ENTRY: No slug conflict, add directly
        localAnimes.push({
          ...ext,
          id: nextId++,
          slug: ext.slug
        } as Anime);
        changesMade = true;
      }
    });

    if (changesMade) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localAnimes));
    }

    return localAnimes;
  },

  login: (pass: string): boolean => {
    if (pass === "886424") {
      localStorage.setItem(AUTH_KEY, "1");
      return true;
    }
    return false;
  },

  isLoggedIn: (): boolean => {
    return localStorage.getItem(AUTH_KEY) === "1";
  },

  logout: (): void => {
    localStorage.removeItem(AUTH_KEY);
  },

  // --- FAVORITOS ---

  getFavorites: (): string[] => {
    const stored = localStorage.getItem(FAV_KEY);
    return stored ? JSON.parse(stored) : [];
  },

  isFavorite: (slug: string): boolean => {
    const favs = storageService.getFavorites();
    return favs.includes(slug);
  },

  toggleFavorite: (slug: string): boolean => {
    let favs = storageService.getFavorites();
    const index = favs.indexOf(slug);
    let isAdded = false;

    if (index > -1) {
      // Remove
      favs.splice(index, 1);
    } else {
      // Adiciona
      favs.push(slug);
      isAdded = true;
    }

    localStorage.setItem(FAV_KEY, JSON.stringify(favs));
    return isAdded;
  }
};