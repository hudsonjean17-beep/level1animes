
// Lista de espelhos da API Consumet (GogoAnime)
// Usamos múltiplos endpoints para garantir que se um cair (Erro 500/Timeout),
// o sistema tente o próximo automaticamente.
const MIRRORS = [
    'https://consumet-api-clone.vercel.app/anime/gogoanime',
    'https://consumet-api-psi.vercel.app/anime/gogoanime',
    'https://anitaku-api-haki.vercel.app/anime/gogoanime',
    'https://consumet-jade.vercel.app/anime/gogoanime',
    'https://api.consumet.org/anime/gogoanime'
];

interface CacheEntry {
    data: any;
    expiry: number;
}

// Cache em memória para resultados prontos
const apiCache = new Map<string, CacheEntry>();

// Cache para requisições em andamento (Deduplicação)
// Se duas chamadas pedirem a mesma URL ao mesmo tempo, usam a mesma Promise.
const pendingRequests = new Map<string, Promise<any>>();

let currentMirrorIndex = 0;

// Limpa o cache se ficar muito grande para evitar vazamento de memória
function cleanupCache() {
    if (apiCache.size > 200) {
        const now = Date.now();
        for (const [key, value] of apiCache.entries()) {
            if (value.expiry < now) {
                apiCache.delete(key);
            }
        }
        // Se ainda estiver grande, limpa tudo (reseta)
        if (apiCache.size > 150) {
            apiCache.clear();
        }
    }
}

// Helper interno para fazer fetch com rotação de mirrors, cache e deduplicação
async function fetchJson(endpoint: string, ttlMinutes: number = 60): Promise<any> {
    const cacheKey = endpoint;
    const now = Date.now();

    // 1. Verifica Cache de Resultados
    if (apiCache.has(cacheKey)) {
        const entry = apiCache.get(cacheKey)!;
        if (now < entry.expiry) {
            return entry.data;
        }
        apiCache.delete(cacheKey);
    }

    // 2. Verifica Deduplicação (Requisição em andamento)
    if (pendingRequests.has(cacheKey)) {
        return pendingRequests.get(cacheKey);
    }

    // 3. Inicia Nova Requisição
    const requestPromise = (async () => {
        let attempts = 0;
        const maxRetries = MIRRORS.length;

        while (attempts < maxRetries) {
            const baseUrl = MIRRORS[currentMirrorIndex];
            // Garante formatação correta da URL
            const url = `${baseUrl}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;

            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 segundos de timeout

                const res = await fetch(url, { signal: controller.signal });
                clearTimeout(timeoutId);

                if (!res.ok) throw new Error(`Status ${res.status}`);
                
                const text = await res.text();
                // Proteção contra páginas de erro HTML (comum em Vercel/Cloudflare)
                if (text.trim().startsWith('<')) throw new Error("Resposta HTML inválida");
                
                const data = JSON.parse(text);

                // Salva no Cache de Sucesso
                cleanupCache();
                apiCache.set(cacheKey, {
                    data,
                    expiry: now + (ttlMinutes * 60 * 1000)
                });

                return data;

            } catch (error) {
                console.warn(`⚠️ Mirror falhou (${baseUrl}):`, error);
                // Rotaciona para o próximo mirror
                currentMirrorIndex = (currentMirrorIndex + 1) % MIRRORS.length;
                attempts++;
            }
        }

        throw new Error("Todos os espelhos de streaming falharam.");
    })();

    // Registra a promessa pendente
    pendingRequests.set(cacheKey, requestPromise);

    try {
        const result = await requestPromise;
        return result;
    } finally {
        // Remove da lista de pendentes, independente de sucesso ou erro
        pendingRequests.delete(cacheKey);
    }
}

// Validador de URL de vídeo
function isValidVideoUrl(url: string): boolean {
    if (!url) return false;
    // Aceita m3u8, mp4 e links conhecidos de embed
    return url.includes('.m3u8') || 
           url.includes('.mp4') || 
           url.includes('gogoplay') || 
           url.includes('goload') ||
           url.includes('playtaku');
}

export const streamingService = {
    /**
     * Pesquisa um anime pelo título no provedor de streaming (GogoAnime).
     */
    searchAnime: async (query: string) => {
        try {
            return await fetchJson(`/${encodeURIComponent(query)}`, 60);
        } catch (error) {
            console.error("Erro na busca de streaming:", error);
            return { results: [] };
        }
    },

    /**
     * Busca informações detalhadas (incluindo lista de episódios) pelo ID do GogoAnime.
     */
    getAnimeInfo: async (id: string) => {
        try {
            return await fetchJson(`/info/${id}`, 60);
        } catch (error) {
            console.error("Erro ao buscar info de streaming:", error);
            return null;
        }
    },

    /**
     * Busca o link do vídeo para um episódio específico.
     * Prioriza o link Embed (Iframe) pois links diretos expiram e tem bloqueio CORS.
     */
    getStreamSource: async (episodeId: string): Promise<string> => {
        try {
            // TTL curto (20 min) pois links de streaming expiram
            const data = await fetchJson(`/watch/${episodeId}`, 20);
            
            // ESTRATÉGIA PRINCIPAL: Usar o Embed URL (Referer)
            // A maioria das respostas da Consumet para GogoAnime contém o link do player em headers.Referer
            if (data.headers && data.headers.Referer && isValidVideoUrl(data.headers.Referer)) {
                return data.headers.Referer;
            }

            // ESTRATÉGIA SECUNDÁRIA: Procurar links diretos m3u8/mp4
            const sources = data.sources || [];
            
            // Tenta achar o de melhor qualidade primeiro ('default' ou 'backup')
            const bestSource = sources.find((s: any) => s.quality === 'default') || sources[0];

            if (bestSource && isValidVideoUrl(bestSource.url)) {
                return bestSource.url;
            }

            throw new Error("Nenhuma fonte de vídeo compatível encontrada.");
        } catch (error) {
            console.error("❌ Falha ao carregar vídeo real:", error);
            // Não retornamos fallback. Lançamos erro para a UI tratar.
            throw error;
        }
    }
};
