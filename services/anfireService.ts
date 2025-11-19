
import { Anime, Episode } from '../types';
import { storageService } from './storageService';
import { streamingService } from './streamingService';
import { animeFireScraper } from './animeFireScraper';
import { seanimeService } from './seanimeService';

// --- CONFIGURAÇÃO DE APIs ---

const ANILIST_API = 'https://graphql.anilist.co';

// --- HELPERS ---

async function translateText(text: string): Promise<string> {
    if (!text) return "";
    try {
        const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=${encodeURIComponent(text)}`;
        const res = await fetch(url);
        const data = await res.json();
        if (Array.isArray(data) && Array.isArray(data[0])) {
            return data[0].map((part: any) => part[0]).join('');
        }
        return text;
    } catch (e) {
        return text;
    }
}

// Gera episódios fictícios para UI quando a API falha
function generateMockEpisodes(count: number): Episode[] {
    return Array.from({ length: count || 12 }, (_, i) => ({
        id: `mock-${i + 1}`,
        number: i + 1,
        title: `Episódio ${i + 1}`,
        url: ""
    })).reverse();
}

// --- ANILIST QUERIES ---

const ANILIST_QUERY = `
query ($page: Int, $perPage: Int, $search: String) {
  Page (page: $page, perPage: $perPage) {
    media (type: ANIME, sort: TRENDING_DESC, search: $search, isAdult: false) {
      id
      title {
        romaji
        english
        native
      }
      description
      coverImage {
        extraLarge
      }
      genres
      episodes
      status
      averageScore
      popularity
      format
      startDate { year }
      trailer {
        id
        site
      }
    }
  }
}
`;

const CRUNCHYROLL_QUERY = `
query ($page: Int, $perPage: Int) {
  Page (page: $page, perPage: $perPage) {
    media (type: ANIME, sort: POPULARITY_DESC, licensedBy: "Crunchyroll", isAdult: false) {
      id
      title {
        romaji
        english
        native
      }
      description
      coverImage {
        extraLarge
      }
      genres
      episodes
      status
      averageScore
      popularity
      format
      startDate { year }
      trailer {
        id
        site
      }
    }
  }
}
`;

// --- SERVIÇO ---

export const anfireService = {

    /**
     * Importa um anime diretamente via URL do AnimeFire (Público)
     */
    importAnimeByUrl: async (url: string): Promise<boolean> => {
        if (!animeFireScraper.isAnimeFireUrl(url)) {
            throw new Error("URL inválida. Certifique-se que é um link do AnimeFire.");
        }

        try {
            console.log("🔗 Importando URL direta do AnimeFire...", url);
            const slug = animeFireScraper.extractSlugFromUrl(url);
            const details = await animeFireScraper.getAnimeDetails(slug);
            
            if (details) {
                // Converte os detalhes para o formato Anime
                const importedAnime: Partial<Anime> = {
                    titulo: details.title,
                    slug: slug,
                    imagem: details.image,
                    descricao: details.description,
                    categoria: "Importado",
                    episodios: details.episodes.length,
                    video: "",
                    providerId: "animefire",
                    episodiosList: details.episodes.map(ep => ({
                        id: ep.id,
                        number: ep.number,
                        title: ep.title,
                        url: ""
                    }))
                };
                
                // Salva no banco de dados
                storageService.syncExternalData([importedAnime]);
                return true;
            }
            return false;
        } catch (e) {
            console.error("Erro ao importar URL:", e);
            throw e;
        }
    },

    /**
     * Busca catálogo.
     */
    getAll: async (query?: string): Promise<Anime[]> => {
        const localAnimes: Partial<Anime>[] = [];

        // CASO ESPECIAL: IMPORTAÇÃO POR URL DIRETA NA BARRA DE BUSCA
        if (query && animeFireScraper.isAnimeFireUrl(query)) {
            await anfireService.importAnimeByUrl(query);
            // Retorna o item recém adicionado
            const slug = animeFireScraper.extractSlugFromUrl(query);
            return storageService.getAll().filter(a => a.slug.includes(slug));
        }


        // 0. Integração Local: SEANIME
        try {
            const seanimeCollection = await seanimeService.getLibrary();
            if (seanimeCollection.length > 0) {
                seanimeCollection.forEach(entry => {
                    if (query && !entry.media.title.romaji.toLowerCase().includes(query.toLowerCase())) return;
                    localAnimes.push({
                        titulo: entry.media.title.english || entry.media.title.romaji,
                        slug: entry.media.id.toString(),
                        imagem: entry.media.coverImage.extraLarge,
                        descricao: "Importado do Seanime Local",
                        categoria: "Biblioteca Local",
                        episodios: entry.media.episodes || 0,
                        video: "", 
                        providerId: "seanime",
                        episodiosList: []
                    });
                });
            }
        } catch (e) { }

        // 1. Tenta AnimeFire (Busca ou Catálogo)
        try {
            let scrapedItems: any[] = [];

            if (query) {
                scrapedItems = await animeFireScraper.search(query);
            } else {
                scrapedItems = await animeFireScraper.getCatalog(3);
                if (scrapedItems.length === 0) {
                    scrapedItems = await animeFireScraper.getLatestEpisodes();
                }
            }
            
            if (scrapedItems.length > 0) {
                scrapedItems.forEach(item => {
                    localAnimes.push({
                        titulo: item.title,
                        slug: item.slug,
                        imagem: item.image,
                        descricao: query ? "Encontrado no AnimeFire" : (item.episode === 'Série' ? 'Anime Completo' : `Novo episódio: ${item.episode}`),
                        categoria: query ? "Resultado" : "Catálogo",
                        episodios: isNaN(Number(item.episode)) ? 12 : Number(item.episode),
                        video: "",
                        providerId: "animefire",
                        episodiosList: []
                    });
                });
            }
        } catch (e) { }

        // 2. Fallback ou Complemento via AniList (Apenas se não for busca por URL)
        if (localAnimes.length < 5) {
            try {
                const variables: any = { page: 1, perPage: 20 };
                if (query && query.trim().length > 0) variables.search = query;

                const response = await fetch(ANILIST_API, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ query: ANILIST_QUERY, variables: variables })
                });

                const json = await response.json();
                const media = json.data?.Page?.media || [];

                const anilistAnimes = await anfireService.processAniListMedia(media);
                localAnimes.push(...anilistAnimes);

            } catch (error) {
                console.error("Erro crítico ao carregar AniList:", error);
            }
        }

        const fullDb = storageService.syncExternalData(localAnimes);
        const currentSlugs = new Set(localAnimes.map(a => a.slug));
        
        if (query) return fullDb.filter(a => currentSlugs.has(a.slug));
        return fullDb.filter(a => currentSlugs.has(a.slug));
    },

    /**
     * Busca especificamente o catálogo da Crunchyroll via AniList.
     */
    getCrunchyrollCatalog: async (): Promise<Anime[]> => {
        try {
            const variables = { page: 1, perPage: 50 };
            const response = await fetch(ANILIST_API, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: CRUNCHYROLL_QUERY, variables: variables })
            });

            const json = await response.json();
            const media = json.data?.Page?.media || [];

            const crAnimes = await anfireService.processAniListMedia(media);
            const localAnimes = storageService.getAll();
            
            // Processa os animes antes de salvar para proteger dados existentes
            const safeAnimes = crAnimes.map(anime => {
                anime.categoria = "Crunchyroll Collection";

                // Verifica se este anime já existe no banco local
                const existing = localAnimes.find(a => a.slug === anime.slug);

                // Se existir e já tiver um provedor de vídeo "Forte" (não anilist/mock),
                // remove o providerId do objeto novo para que o syncExternalData
                // mantenha o provider antigo (funcional).
                if (existing && existing.providerId && 
                    !['anilist', 'anilist-mock'].includes(existing.providerId)
                ) {
                    delete anime.providerId;
                }
                return anime;
            });

            // Sincroniza e retorna
            storageService.syncExternalData(safeAnimes);
            // Filtra retornando apenas os que vieram dessa request
            const slugs = new Set(safeAnimes.map(a => a.slug));
            return storageService.getAll().filter(a => slugs.has(a.slug));

        } catch (error) {
            console.error("Erro ao buscar catálogo Crunchyroll:", error);
            return [];
        }
    },

    // Helper para processar dados crus da AniList
    processAniListMedia: async (mediaList: any[]): Promise<Partial<Anime>[]> => {
        return Promise.all(mediaList.map(async (item: any) => {
            let title = item.title.english || item.title.romaji;
            let desc = item.description?.replace(/<[^>]*>?/gm, '') || "";
            
            const [titlePt, descPt] = await Promise.all([
                translateText(title),
                translateText(desc.slice(0, 300))
            ]);

            return {
                titulo: titlePt,
                slug: item.id.toString(), 
                imagem: item.coverImage.extraLarge,
                descricao: descPt,
                categoria: "AniList",
                episodios: item.episodes || 12,
                video: item.trailer?.site === 'youtube' ? `https://www.youtube.com/embed/${item.trailer.id}` : "",
                providerId: "anilist",
                episodiosList: [],
                averageScore: item.averageScore,
                popularity: item.popularity,
                status: item.status,
                ano: item.startDate?.year,
                format: item.format
            };
        }));
    },

    /**
     * Busca detalhes completos.
     * Tenta conectar metadados da AniList com streaming do GogoAnime.
     */
    getAnimeDetails: async (slug: string): Promise<Anime | undefined> => {
        const localAnime = storageService.getBySlug(slug);
        
        // 0. Seanime (Local)
        if (localAnime?.providerId === 'seanime') return localAnime;

        // 1. AnimeFire (Atualização de anime já identificado como AnimeFire)
        if (localAnime?.providerId === 'animefire' || (localAnime && isNaN(Number(localAnime.slug)))) {
            try {
                const details = await animeFireScraper.getAnimeDetails(slug);
                if (details) {
                    const realEpisodes: Episode[] = details.episodes.map(ep => ({
                        id: ep.id,
                        number: ep.number,
                        title: ep.title,
                        url: ""
                    }));
                    const updatePayload: Partial<Anime> = {
                        slug: slug,
                        titulo: details.title || localAnime?.titulo,
                        descricao: details.description,
                        imagem: details.image || localAnime?.imagem,
                        episodiosList: realEpisodes,
                        episodios: realEpisodes.length,
                        providerId: 'animefire'
                    };
                    const updated = storageService.syncExternalData([updatePayload]);
                    return updated.find(a => a.slug === slug);
                }
            } catch (e) { console.error("Erro AnimeFire:", e); }
        }

        // 2. AUTO-REPAIR / BUSCA DE EPISÓDIOS
        // Se o anime existe localmente (AniList) mas não tem episódios reais ou provider definido
        const needsRepair = localAnime && (
            !localAnime.episodiosList || 
            localAnime.episodiosList.length === 0 || 
            localAnime.providerId === 'anilist' || 
            localAnime.providerId === 'anilist-mock'
        );

        if (needsRepair) {
            console.log(`🔧 Auto-Repair: Buscando episódios reais para '${localAnime.titulo}'...`);
            
            // TENTATIVA A: ANIMEFIRE (BRASIL) - Prioridade
            try {
                const brResults = await animeFireScraper.search(localAnime.titulo);
                // Tenta encontrar o anime nos resultados (primeiro resultado é geralmente o melhor)
                const brMatch = brResults[0]; 
                
                if (brMatch) {
                    console.log(`🇧🇷 Encontrado no AnimeFire: ${brMatch.title}`);
                    const details = await animeFireScraper.getAnimeDetails(brMatch.slug);
                    
                    if (details && details.episodes.length > 0) {
                         const realEpisodes: Episode[] = details.episodes.map(ep => ({
                            id: ep.id,
                            number: ep.number,
                            title: ep.title,
                            url: ""
                        }));

                        const updatePayload: Partial<Anime> = {
                            slug: slug, // Mantém o slug original numérico para navegação
                            episodiosList: realEpisodes,
                            episodios: realEpisodes.length,
                            providerId: 'animefire', // Marca que a fonte agora é AnimeFire
                        };
                        
                        const updated = storageService.syncExternalData([updatePayload]);
                        return updated.find(a => a.slug === slug);
                    }
                }
            } catch (e) {
                console.warn("⚠️ Auto-repair AnimeFire falhou, tentando internacional...");
            }
        }

        // 3. AniList + Streaming Bridge (GogoAnime - Internacional)
        // Se já temos episódios reais e provider válido, E também temos metadados ricos, retorna cache
        if (localAnime?.providerId && 
            localAnime.providerId !== 'anilist' && 
            localAnime.providerId !== 'animefire' && 
            localAnime.episodiosList && localAnime.episodiosList.length > 0 &&
            localAnime.averageScore // Já tem metadados ricos
            ) {
             return localAnime;
        }

        // Tenta buscar dados ricos na AniList e depois buscar no GogoAnime se o AnimeFire falhou
        try {
            const aniListRes = await fetch(ANILIST_API, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({
                    query: `query ($id: Int) { 
                        Media(id: $id) { 
                            title { romaji english native } 
                            episodes 
                            averageScore
                            popularity
                            status
                            format
                            startDate { year }
                            trailer { id site }
                        } 
                    }`,
                    variables: { id: Number(slug) }
                })
            });
            const aniJson = await aniListRes.json();
            const media = aniJson.data?.Media;
            
            // Define lista de termos de busca para tentar encontrar no GogoAnime
            const searchTerms = [];
            if (media?.title?.english) searchTerms.push(media.title.english);
            if (media?.title?.romaji) searchTerms.push(media.title.romaji);
            if (localAnime?.titulo) searchTerms.push(localAnime.titulo);

            // Formata trailer URL
            const trailerUrl = media?.trailer?.site === 'youtube' 
                ? `https://www.youtube.com/embed/${media.trailer.id}` 
                : "";

            // Objeto para atualizar metadados mesmo se não achar streaming
            const metadataPayload: Partial<Anime> = {
                slug: slug,
                averageScore: media?.averageScore,
                popularity: media?.popularity,
                status: media?.status,
                ano: media?.startDate?.year,
                format: media?.format,
                video: trailerUrl || localAnime?.video || ""
            };

            // Limpeza de termos
            const cleanTerms = searchTerms.map(t => 
                t.replace(/\(TV\)/g, '').replace(/\(\d{4}\)/g, '').trim()
            ).filter(Boolean);

            // Tenta buscar no serviço de streaming (GogoAnime)
            let bestMatch = null;
            for (const term of cleanTerms) {
                try {
                    console.log(`🔍 Buscando stream GogoAnime para: ${term}`);
                    
                    const searchPromise = streamingService.searchAnime(term);
                    const timeoutPromise = new Promise((_, reject) => 
                        setTimeout(() => reject(new Error("Search Timeout")), 4000)
                    );

                    const res: any = await Promise.race([searchPromise, timeoutPromise]);

                    if (res.results && res.results.length > 0) {
                        bestMatch = res.results[0];
                        break; 
                    }
                } catch (e) { continue; }
            }

            if (bestMatch) {
                console.log(`✅ Encontrado stream GogoAnime: ${bestMatch.id}`);
                const infoRes = await streamingService.getAnimeInfo(bestMatch.id);
                
                if (infoRes && infoRes.episodes) {
                    const realEpisodes: Episode[] = infoRes.episodes.map((ep: any) => ({
                        id: ep.id,
                        number: ep.number,
                        title: `Episódio ${ep.number}`,
                        url: ""
                    })).reverse();

                    const updatePayload: Partial<Anime> = {
                        ...metadataPayload,
                        providerId: bestMatch.id, // ID do GogoAnime
                        episodiosList: realEpisodes,
                        episodios: realEpisodes.length
                    };

                    const updated = storageService.syncExternalData([updatePayload]);
                    return updated.find(a => a.slug === slug);
                }
            }

            // Se falhar em achar streaming real, mas temos dados da AniList
            // Salva os metadados ricos pelo menos e gera mock
            console.warn("⚠️ Streaming não encontrado. Usando dados da AniList.");
            const mockEps = generateMockEpisodes(media?.episodes || localAnime?.episodios || 12);
            
            const fallbackPayload: Partial<Anime> = {
                ...metadataPayload,
                providerId: 'anilist-mock',
                episodiosList: mockEps,
                episodios: mockEps.length
            };
            
            const updatedFallback = storageService.syncExternalData([fallbackPayload]);
            return updatedFallback.find(a => a.slug === slug);

        } catch (error) {
            console.warn("⚠️ Erro geral ao detalhar anime:", error);
            return localAnime;
        }
    },

    /**
     * Obtém link do vídeo.
     */
    getStreamLink: async (episodeId: string): Promise<string> => {
        if (episodeId.startsWith('mock-')) {
            throw new Error("Episódio indisponível (Mock Data)");
        }
        
        if (episodeId.includes('animefire') || episodeId.startsWith('/video') || episodeId.startsWith('https')) {
            return await animeFireScraper.getVideoSource(episodeId);
        }

        return await streamingService.getStreamSource(episodeId);
    }
};
