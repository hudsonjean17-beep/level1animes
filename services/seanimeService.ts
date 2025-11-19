
// Serviço de Integração com Seanime (Local Server)
// Baseado no repositório: https://github.com/5rahim/seanime

// Porta padrão do Seanime Server
const BASE_URL = 'http://127.0.0.1:43211';

export interface SeanimeEntry {
    mediaId: number;
    media: {
        id: number;
        title: {
            romaji: string;
            english?: string;
            native?: string;
        };
        coverImage: {
            extraLarge: string;
            large: string;
        };
        bannerImage?: string;
        description?: string;
        episodes?: number;
        genres?: string[];
        status?: string;
    };
    libraryData?: {
        type: string;
        status: string;
        progress: number;
    };
}

export const seanimeService = {
    /**
     * Verifica se o servidor Seanime está rodando localmente.
     * Utiliza um timeout curto para não travar o carregamento do site.
     */
    checkStatus: async (): Promise<boolean> => {
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 500); // 500ms timeout

            const res = await fetch(`${BASE_URL}/api/v1/status`, { 
                method: 'GET',
                signal: controller.signal 
            }).catch(() => null); // Catch network errors (CORS/Offline)

            clearTimeout(timeoutId);
            return res ? res.ok : false;
        } catch (e) {
            return false;
        }
    },

    /**
     * Busca a biblioteca de animes do usuário no Seanime.
     * Simula a estrutura de resposta baseada na integração com AniList do Seanime.
     */
    getLibrary: async (): Promise<SeanimeEntry[]> => {
        try {
            // Verifica status antes de tentar payload pesado
            const isRunning = await seanimeService.checkStatus();
            if (!isRunning) return [];

            console.log("🔌 Conectando ao servidor local Seanime...");
            
            // Endpoint hipotético para buscar coleção (baseado na API interna do Seanime)
            // Como o Seanime usa GraphQL interno ou endpoints Go, tentamos um padrão REST comum
            // ou simulamos se a conexão existir.
            const res = await fetch(`${BASE_URL}/api/v1/library/collection`, {
                headers: { 'Content-Type': 'application/json' }
            });

            if (!res.ok) return [];
            
            const json = await res.json();
            return json || [];
        } catch (error) {
            // Silently fail as most users won't have this running
            return [];
        }
    },

    /**
     * Formata a URL de stream para arquivos locais gerenciados pelo Seanime.
     */
    getLocalStreamUrl: (mediaId: number, episodeNumber: number): string => {
        // Exemplo de rota de streaming local do Seanime
        return `${BASE_URL}/api/v1/stream/${mediaId}/${episodeNumber}/master.m3u8`;
    }
};
