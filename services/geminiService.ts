import { GoogleGenAI } from "@google/genai";

export const getAnimeRecommendations = async (query: string): Promise<string> => {
  if (!process.env.API_KEY) {
    return JSON.stringify([{ title: "Erro", reason: "Chave de API não configurada.", genre: "Sistema" }]);
  }

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const prompt = `Atue como um especialista em animes (otaku).
    O usuário pediu recomendações baseadas em: "${query}".
    
    Sua tarefa é sugerir 5 animes.
    
    Responda EXCLUSIVAMENTE com um JSON.
    O formato deve ser estritamente este array de objetos:
    [
      { 
        "title": "Nome do Anime", 
        "reason": "Uma explicação curta e convincente de porque este anime combina com o pedido.",
        "genre": "Gênero Principal"
      }
    ]

    Se o usuário não digitou algo válido, sugira 5 animes populares.
    Responda em Português do Brasil.`;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        temperature: 0.7,
        responseMimeType: 'application/json',
      }
    });

    let text = response.text || "[]";
    return text;
  } catch (error) {
    console.error("Gemini API Error:", error);
    return JSON.stringify([{ title: "Erro", reason: "Não foi possível contatar a IA no momento.", genre: "Erro" }]);
  }
};

export interface SmartImportItem {
  animeName: string;
  episodeNumber: number;
  url: string;
}

export const parseSmartImportList = async (rawText: string): Promise<SmartImportItem[]> => {
  if (!process.env.API_KEY) return [];

  try {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const prompt = `Analise a lista de texto abaixo. Cada linha (ou bloco) pode conter o nome de um anime, o número do episódio e um link (URL).
    
    TEXTO BRUTO:
    """
    ${rawText}
    """

    SUA TAREFA:
    Extraia estruturadamente os dados.
    1. Identifique o Nome do Anime (Anime Name). Se houver variações (ex: "Naruto Shippuden Ep 1"), extraia o nome limpo ("Naruto Shippuden").
    2. Identifique o Número do Episódio (Episode Number). Se não houver número explícito, tente deduzir ou use 1.
    3. Identifique a URL do vídeo.

    Responda EXCLUSIVAMENTE com um JSON Array neste formato:
    [
      { "animeName": "String", "episodeNumber": Int, "url": "String" }
    ]
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        temperature: 0.1, // Baixa temperatura para ser preciso
        responseMimeType: 'application/json',
      }
    });

    const text = response.text || "[]";
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Erro na IA Smart Import:", error);
    return [];
  }
};