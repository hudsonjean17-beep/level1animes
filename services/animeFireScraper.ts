
// Serviço de Scraping para AnimeFire.plus
// Utiliza um Proxy CORS para contornar restrições do navegador

const PROXY_URL = 'https://corsproxy.io/?';
const BASE_URL = 'https://animefire.plus';

// Helper para fazer o fetch e parsear o HTML
async function fetchDOM(path: string): Promise<Document> {
    const target = `${BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`;
    const url = `${PROXY_URL}${encodeURIComponent(target)}`;
    
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Falha ao acessar AnimeFire: ${res.status}`);
    
    const html = await res.text();
    const parser = new DOMParser();
    return parser.parseFromString(html, 'text/html');
}

// Helper para extrair slug de URLs variadas do AnimeFire
function extractSlugInternal(href: string): string {
    if (!href) return '';
    
    // Remove domínio se existir
    let path = href.replace(BASE_URL, '').replace('https://animefire.plus', '');
    
    // Remove query params se houver
    path = path.split('?')[0];

    const parts = path.split('/').filter(p => p.length > 0);
    
    // Padrão: /video/slug/episodio
    if (path.includes('/video/') && parts.length >= 2) {
        return parts[1];
    }
    
    // Padrão: /anime/slug ou /animes/slug-todos-os-episodios
    // Geralmente é a última parte, mas se tiver "todos-os-episodios", removemos o sufixo
    const lastPart = parts[parts.length - 1];
    return lastPart.replace('-todos-os-episodios', '');
}

// Helper centralizado para parsear card de anime
function parseAnimeCard(article: Element): ScrapedAnime | null {
    const linkEl = article.querySelector('a');
    const imgEl = article.querySelector('img');
    const titleEl = article.querySelector('.card-title');
    const epEl = article.querySelector('.badge');

    if (!linkEl || !imgEl || !titleEl) return null;

    const href = linkEl.getAttribute('href') || '';
    const slug = extractSlugInternal(href);
    
    if (!slug) return null;

    return {
        title: titleEl.textContent?.trim() || 'Sem título',
        slug: slug,
        image: imgEl.getAttribute('data-src') || imgEl.getAttribute('src') || '',
        link: href,
        // Se tiver badge de episódio usa ele, senão verifica se é link de catálogo
        episode: epEl?.textContent?.trim() || (href.includes('todos-os-episodios') ? 'Série' : '1')
    };
}

export interface ScrapedAnime {
    title: string;
    slug: string;
    image: string;
    link: string;
    episode?: string;
}

export const animeFireScraper = {
    
    /**
     * Verifica se a string fornecida é uma URL válida do AnimeFire.
     */
    isAnimeFireUrl: (query: string): boolean => {
        return query.includes('animefire.plus') && (query.includes('/animes/') || query.includes('/anime/') || query.includes('/video/'));
    },

    /**
     * Extrai o slug de uma URL completa fornecida pelo usuário.
     */
    extractSlugFromUrl: (url: string): string => {
        return extractSlugInternal(url);
    },

    /**
     * Busca os últimos episódios lançados na Home do AnimeFire.
     */
    getLatestEpisodes: async (): Promise<ScrapedAnime[]> => {
        try {
            const doc = await fetchDOM('/');
            const articles = doc.querySelectorAll('article.card');
            const items: ScrapedAnime[] = [];

            articles.forEach(article => {
                const anime = parseAnimeCard(article);
                if (anime) items.push(anime);
            });

            return items;
        } catch (error) {
            console.error("Erro no scraper do AnimeFire (Latest):", error);
            return [];
        }
    },

    /**
     * Busca o catálogo completo de animes.
     * Varre as primeiras páginas de /todos-os-animes para popular o banco.
     */
    getCatalog: async (pagesToFetch = 3): Promise<ScrapedAnime[]> => {
        const allItems: ScrapedAnime[] = [];
        
        for (let i = 1; i <= pagesToFetch; i++) {
            try {
                console.log(`📡 Scraping AnimeFire Catálogo Página ${i}...`);
                const doc = await fetchDOM(`/todos-os-animes/pag/${i}`);
                const articles = doc.querySelectorAll('article.card');
                
                articles.forEach(article => {
                    const anime = parseAnimeCard(article);
                    if (anime) {
                        // Força o status para Série no catálogo se não veio definido
                        if (anime.episode === '1' && anime.link.includes('todos-os-episodios')) {
                            anime.episode = 'Série';
                        }
                        allItems.push(anime);
                    }
                });
            } catch (e) {
                console.warn(`Erro ao buscar página ${i} do catálogo:`, e);
                break;
            }
        }

        return allItems;
    },

    /**
     * Realiza busca textual no AnimeFire.
     */
    search: async (query: string): Promise<ScrapedAnime[]> => {
        try {
            // AnimeFire usa buscas baseadas em URL slug (ex: /pesquisar/naruto-shippuden)
            // Espaços devem virar hífens e tudo minúsculo
            const formattedQuery = query.trim().toLowerCase()
                .replace(/[^\w\s-]/g, '') // Remove caracteres especiais
                .replace(/\s+/g, '-');    // Troca espaços por hífens

            if (!formattedQuery) return [];

            const doc = await fetchDOM(`/pesquisar/${formattedQuery}`);
            const articles = doc.querySelectorAll('article.card');
            const items: ScrapedAnime[] = [];

            articles.forEach(article => {
                const anime = parseAnimeCard(article);
                if (anime) {
                    anime.episode = 'Info'; // Resultados de busca geralmente levam à info
                    items.push(anime);
                }
            });

            return items;
        } catch (error) {
            // 404 geralmente significa "Nenhum resultado encontrado" nesta estrutura de URL
            console.warn("Scraper AnimeFire (Search) - Provavelmente sem resultados:", error);
            return [];
        }
    },

    /**
     * Busca detalhes do anime e lista de episódios.
     */
    getAnimeDetails: async (slug: string) => {
        try {
            // Normaliza o slug se ele já não tiver o sufixo esperado ou se tiver vindo cru
            let path = `/animes/${slug}-todos-os-episodios`;
            
            // Se o slug já parece conter o sufixo (extraído de URL direta), ajustamos
            if (slug.endsWith('-todos-os-episodios')) {
                path = `/animes/${slug}`;
            }

            const doc = await fetchDOM(path);
            
            const sinopseDiv = doc.querySelector('.divSinopse') || doc.querySelector('#sinopse');
            const description = sinopseDiv?.textContent?.trim() || "Descrição indisponível.";

            const titleH1 = doc.querySelector('h1');
            const title = titleH1?.textContent?.trim() || slug;

            const coverImg = doc.querySelector('.divCapa img') || doc.querySelector('img.img-fluid');
            const image = coverImg?.getAttribute('data-src') || coverImg?.getAttribute('src') || '';

            const episodeLinks = doc.querySelectorAll('a.lEp');
            const episodes = Array.from(episodeLinks).map(a => {
                const href = a.getAttribute('href') || '';
                const text = a.textContent?.trim() || '';
                
                const numberMatch = text.match(/\d+/);
                const number = numberMatch ? parseInt(numberMatch[0]) : 0;

                return {
                    id: href, // O ID será a URL parcial (ex: /video/slug/ep)
                    number: number,
                    title: text || `Episódio ${number}`
                };
            });

            return {
                title,
                description,
                image,
                episodes: episodes
            };

        } catch (error) {
            console.error(`Erro ao detalhar anime ${slug} no AnimeFire:`, error);
            return null;
        }
    },

    /**
     * Entra na página do episódio e extrai o iframe do vídeo.
     */
    getVideoSource: async (episodeUrl: string): Promise<string> => {
        try {
            const path = episodeUrl.replace(BASE_URL, '');
            const doc = await fetchDOM(path);

            // Tenta encontrar o iframe principal (geralmente blogger ou player próprio)
            const iframes = doc.querySelectorAll('iframe');
            
            for (let i = 0; i < iframes.length; i++) {
                const src = iframes[i].getAttribute('src') || '';
                // Filtra iframes de redes sociais e anúncios comuns
                if (src && !src.includes('facebook') && !src.includes('google') && !src.includes('twitter') && !src.includes('disqus')) {
                    return src;
                }
            }

            // Fallback: busca tag video direta
            const video = doc.querySelector('video source');
            if (video) {
                return video.getAttribute('src') || '';
            }

            // Fallback 2: busca dados JSON dentro da página que possam conter o link (comum em sites modernos)
            const scripts = doc.querySelectorAll('script');
            for (let i = 0; i < scripts.length; i++) {
                const content = scripts[i].textContent || '';
                if (content.includes('data-video')) {
                     // Lógica específica de extração se necessário
                }
            }

            throw new Error("Vídeo não encontrado na página");
        } catch (error) {
            console.error("Erro ao extrair vídeo:", error);
            return '';
        }
    }
};
