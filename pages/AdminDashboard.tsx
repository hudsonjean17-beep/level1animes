
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { storageService } from '../services/storageService';
import { anfireService } from '../services/anfireService';
import { parseSmartImportList, SmartImportItem } from '../services/geminiService';
import { Anime, Episode } from '../types';
import { Trash2, Plus, MonitorPlay, Image as ImageIcon, FileText, Link as LinkIcon, Download, Loader2, Film, HardDrive, List, Brain, CheckCircle, XCircle, HelpCircle, Copy } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [animes, setAnimes] = useState<Anime[]>([]);
  
  // Estado Importação URL
  const [importUrl, setImportUrl] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  // Estado Smart Import (IA)
  const [smartText, setSmartText] = useState('');
  const [isSmartProcessing, setIsSmartProcessing] = useState(false);
  const [smartLogs, setSmartLogs] = useState<string[]>([]);

  // Estado Gerenciamento de Episódios Manual
  const [selectedAnimeSlug, setSelectedAnimeSlug] = useState('');
  
  // Aba Manual
  const [epMode, setEpMode] = useState<'single' | 'bulk'>('single');
  
  // Single
  const [epNumber, setEpNumber] = useState(1);
  const [epUrl, setEpUrl] = useState('');

  // Bulk
  const [bulkText, setBulkText] = useState('');
  const [bulkStartNum, setBulkStartNum] = useState(1);

  // Estado do Formulário Manual (Anime)
  const [titulo, setTitulo] = useState('');
  const [slug, setSlug] = useState('');
  const [descricao, setDescricao] = useState('');
  const [imagem, setImagem] = useState('');
  const [video, setVideo] = useState('');
  const [categoria, setCategoria] = useState('');
  const [episodios, setEpisodios] = useState(12);

  // Helper Bunny
  const [showBunnyHelp, setShowBunnyHelp] = useState(false);

  useEffect(() => {
    if (!storageService.isLoggedIn()) {
      navigate('/admin/login');
      return;
    }
    refreshList();
  }, [navigate]);

  const refreshList = () => {
    setAnimes(storageService.getAll());
  };

  // --- SMART IMPORT IA ---
  const handleSmartImport = async () => {
    if (!smartText.trim()) return alert("Cole o texto com links e nomes.");
    
    setIsSmartProcessing(true);
    setSmartLogs(["🔄 Analisando texto com IA (Gemini)..."]);

    try {
        // 1. IA processa o texto e retorna estrutura JSON
        const items: SmartImportItem[] = await parseSmartImportList(smartText);
        
        if (items.length === 0) {
            setSmartLogs(prev => [...prev, "❌ IA não conseguiu identificar nenhum padrão válido."]);
            setIsSmartProcessing(false);
            return;
        }

        setSmartLogs(prev => [...prev, `✅ IA identificou ${items.length} itens. Processando...`]);

        let successCount = 0;

        // 2. Processa cada item
        for (const item of items) {
            const { animeName, episodeNumber, url } = item;
            
            // Normaliza nome para busca
            const cleanName = animeName.trim();
            
            // Tenta encontrar no banco local (busca simples por inclusão de string)
            let targetAnime = animes.find(a => 
                a.titulo.toLowerCase().includes(cleanName.toLowerCase()) || 
                a.slug.includes(cleanName.toLowerCase().replace(/\s+/g, '-'))
            );

            // Se não achou, tenta BUSCAR na API e adicionar ao banco
            if (!targetAnime) {
                setSmartLogs(prev => [...prev, `🔍 "${cleanName}" não encontrado. Buscando metadados online...`]);
                try {
                    // Usa o serviço de busca que já sincroniza com o banco
                    const searchResults = await anfireService.getAll(cleanName);
                    // Pega o primeiro resultado que deve ser o mais relevante
                    if (searchResults.length > 0) {
                        targetAnime = searchResults[0];
                        // Atualiza lista local para próxima iteração
                        setAnimes(storageService.getAll());
                        setSmartLogs(prev => [...prev, `✨ Anime criado: ${targetAnime?.titulo}`]);
                    }
                } catch (e) {
                    setSmartLogs(prev => [...prev, `⚠️ Falha ao buscar metadados para: ${cleanName}`]);
                }
            }

            // Se ainda não tem anime (API falhou), cria um Stub manual básico
            if (!targetAnime) {
                 const stubSlug = cleanName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
                 storageService.add({
                     titulo: cleanName,
                     slug: stubSlug,
                     descricao: "Adicionado via Importação Inteligente",
                     imagem: "https://picsum.photos/300/450", // Placeholder
                     episodios: episodeNumber,
                     categoria: "Importado",
                     video: "",
                     providerId: 'manual-smart'
                 });
                 setAnimes(storageService.getAll()); // Refresh
                 targetAnime = storageService.getBySlug(stubSlug);
                 setSmartLogs(prev => [...prev, `🆕 Anime criado manualmente: ${cleanName}`]);
            }

            // Adiciona o episódio
            if (targetAnime) {
                const success = storageService.addEpisode(targetAnime.slug, {
                    id: `smart-${Date.now()}-${Math.random()}`,
                    number: episodeNumber,
                    title: `Episódio ${episodeNumber}`,
                    url: url
                });
                if (success) {
                    successCount++;
                    setSmartLogs(prev => [...prev, `➕ Ep ${episodeNumber} adicionado a ${targetAnime?.titulo}`]);
                }
            }
        }

        setSmartLogs(prev => [...prev, `🎉 Concluído! ${successCount} episódios processados.`]);
        setSmartText('');
        refreshList();

    } catch (error) {
        console.error(error);
        setSmartLogs(prev => [...prev, "❌ Erro crítico no processamento."]);
    } finally {
        setIsSmartProcessing(false);
    }
  };

  // --- IMPORT URL ---
  const handleImportUrl = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!importUrl) return;
      
      setIsImporting(true);
      try {
          const success = await anfireService.importAnimeByUrl(importUrl);
          if (success) {
              alert("Anime importado com sucesso! Detalhes e episódios foram salvos.");
              setImportUrl('');
              refreshList();
          } else {
              alert("Não foi possível importar. Verifique a URL.");
          }
      } catch (error) {
          alert("Erro na importação. Verifique o console.");
          console.error(error);
      } finally {
          setIsImporting(false);
      }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!titulo || !slug) return alert("Preencha os campos obrigatórios");

    storageService.add({
      titulo,
      slug: slug.toLowerCase().replace(/\s+/g, '-'),
      descricao,
      imagem: imagem || 'https://picsum.photos/400/600',
      video: video || '',
      categoria: categoria || 'Geral',
      episodios: Number(episodios)
    });

    // Resetar formulário
    setTitulo('');
    setSlug('');
    setDescricao('');
    setImagem('');
    setVideo('');
    setCategoria('');
    setEpisodios(12);
    
    refreshList();
  };

  const handleAddEpisodeSingle = (e: React.FormEvent) => {
      e.preventDefault();
      if (!selectedAnimeSlug || !epUrl) return alert("Selecione um anime e preencha a URL");

      const success = storageService.addEpisode(selectedAnimeSlug, {
          id: `manual-${Date.now()}`,
          number: Number(epNumber),
          title: `Episódio ${epNumber}`,
          url: epUrl
      });

      if (success) {
          alert(`Episódio ${epNumber} adicionado com sucesso!`);
          setEpUrl('');
          setEpNumber(prev => prev + 1);
          refreshList();
      } else {
          alert("Erro ao adicionar episódio.");
      }
  };

  const handleAddEpisodeBulk = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAnimeSlug || !bulkText) return alert("Cole a lista de links");

    const lines = bulkText.split('\n');
    const newEpisodes: Episode[] = [];
    let count = Number(bulkStartNum);

    lines.forEach(line => {
        const cleanLine = line.trim();
        if (!cleanLine) return;

        // Tenta extrair URL
        const urlMatch = cleanLine.match(/(https?:\/\/[^\s]+)/);
        if (!urlMatch) return; // Se não tem link, ignora
        const url = urlMatch[0];

        // Tenta extrair numero no começo da linha (Ex: "12 https://...")
        const numMatch = cleanLine.match(/^(\d+)/);
        let num = count;
        
        if (numMatch) {
            num = parseInt(numMatch[1]);
            // Se o usuário forneceu número, atualizamos o contador automático para o próximo
            if (num >= count) count = num + 1; 
        } else {
            // Sem número explicito, usa o contador
            count++;
        }

        newEpisodes.push({
            id: `manual-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            number: num,
            title: `Episódio ${num}`,
            url: url
        });
    });

    if (newEpisodes.length === 0) {
        return alert("Nenhum link válido encontrado.");
    }

    const success = storageService.bulkAddEpisodes(selectedAnimeSlug, newEpisodes);

    if (success) {
        alert(`${newEpisodes.length} episódios importados com sucesso!`);
        setBulkText('');
        refreshList();
    } else {
        alert("Erro ao salvar episódios em massa.");
    }
  };

  const handleDelete = (id: number) => {
    if (window.confirm('Tem certeza que deseja excluir este anime?')) {
      storageService.delete(id);
      refreshList();
    }
  };

  const handleDeleteEpisode = (animeSlug: string, epId: string) => {
      if (window.confirm('Remover este episódio?')) {
          storageService.deleteEpisode(animeSlug, epId);
          refreshList();
      }
  };

  const selectedAnime = animes.find(a => a.slug === selectedAnimeSlug);

  return (
    <main className="max-w-7xl mx-auto p-6">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-white">Painel Administrativo</h1>
        <p className="text-zinc-400">Gerencie o catálogo de animes do site.</p>
      </header>

      <div className="grid lg:grid-cols-3 gap-8">
        
        {/* COLUNA 1: FERRAMENTAS DE IMPORTAÇÃO */}
        <div className="lg:col-span-1 space-y-8">
            
            {/* IMPORTAÇÃO INTELIGENTE (IA) */}
            <div className="bg-gradient-to-br from-zinc-900 to-zinc-800 border border-zinc-700 p-6 rounded-xl shadow-lg relative overflow-hidden group">
                <div className="absolute -right-6 -top-6 bg-green-500/10 w-32 h-32 rounded-full blur-2xl group-hover:bg-green-500/20 transition"></div>
                
                <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2 relative z-10">
                    <Brain size={20} className="text-green-400" /> Smart Import IA
                </h2>
                <p className="text-zinc-400 text-xs mb-3">
                    Cole texto misturado (Ex: "Naruto Ep 1 https://drive..."). A IA identifica o anime, cria se não existir e adiciona o episódio.
                </p>
                
                <textarea
                    value={smartText}
                    onChange={(e) => setSmartText(e.target.value)}
                    rows={4}
                    placeholder="Cole sua lista bagunçada aqui..."
                    className="w-full bg-zinc-950 border border-zinc-700 rounded-lg p-3 text-white text-xs font-mono mb-3 focus:ring-2 focus:ring-green-600 focus:outline-none"
                />
                
                <button
                    onClick={handleSmartImport}
                    disabled={isSmartProcessing || !smartText}
                    className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white font-bold py-2 rounded-lg transition flex items-center justify-center gap-2 text-sm relative z-10"
                >
                    {isSmartProcessing ? <Loader2 className="animate-spin" size={16} /> : "Processar com IA"}
                </button>

                {/* Logs da IA */}
                {smartLogs.length > 0 && (
                    <div className="mt-3 bg-zinc-950 rounded border border-zinc-800 p-2 max-h-32 overflow-y-auto custom-scrollbar">
                        {smartLogs.map((log, idx) => (
                            <div key={idx} className="text-[10px] text-zinc-300 font-mono mb-1 border-b border-zinc-900/50 pb-1 last:border-0">
                                {log}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* IMPORTAÇÃO RÁPIDA (URL) */}
            <div className="bg-blue-900/20 border border-blue-500/30 p-6 rounded-xl">
                <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Download size={20} className="text-blue-400" /> Importação Direta
                </h2>
                <p className="text-zinc-400 text-xs mb-4">
                    Cole URL do <strong>animefire.plus</strong> ("todos-os-episodios").
                </p>
                <form onSubmit={handleImportUrl} className="flex gap-2 flex-col">
                    <div className="relative">
                        <LinkIcon size={16} className="absolute left-3 top-3 text-zinc-500" />
                        <input 
                            value={importUrl}
                            onChange={(e) => setImportUrl(e.target.value)}
                            placeholder="https://animefire.plus/..."
                            className="w-full bg-zinc-950 border border-zinc-700 rounded-lg py-2 pl-10 text-white text-sm focus:ring-2 focus:ring-blue-600 focus:outline-none"
                        />
                    </div>
                    <button 
                        type="submit" 
                        disabled={isImporting || !importUrl}
                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-2 rounded-lg transition flex items-center justify-center gap-2 text-sm"
                    >
                        {isImporting ? <Loader2 className="animate-spin" size={16} /> : "Importar"}
                    </button>
                </form>
            </div>

            {/* ADIÇÃO MANUAL (FORM) */}
             <div className="bg-zinc-900 p-6 rounded-xl border border-zinc-800">
                <h2 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <Plus size={20} className="text-zinc-400" /> Cadastro Manual
                </h2>
                <form onSubmit={handleSubmit} className="space-y-3">
                    <input value={titulo} onChange={e => setTitulo(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-xs" placeholder="Título" />
                    <input value={slug} onChange={e => setSlug(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-xs" placeholder="Slug" />
                    <div className="grid grid-cols-2 gap-2">
                         <input value={categoria} onChange={e => setCategoria(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-xs" placeholder="Categoria" />
                         <input type="number" value={episodios} onChange={e => setEpisodios(Number(e.target.value))} className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-xs" placeholder="Qtd Eps" />
                    </div>
                    <input value={imagem} onChange={e => setImagem(e.target.value)} className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-xs" placeholder="URL da Capa" />
                    <textarea value={descricao} onChange={e => setDescricao(e.target.value)} rows={2} className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-xs" placeholder="Sinopse..." />
                    
                    <button type="submit" className="w-full bg-zinc-700 hover:bg-zinc-600 text-white font-bold py-2 rounded text-xs transition">Criar</button>
                </form>
            </div>
        </div>

        {/* COLUNA 2: GERENCIADOR DE EPISÓDIOS E LISTA */}
        <div className="lg:col-span-2 space-y-8">
            
            {/* GERENCIADOR DE EPISÓDIOS */}
            <div className="bg-purple-900/20 border border-purple-500/30 p-6 rounded-xl">
                <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <HardDrive size={20} className="text-purple-400" /> Gerenciar Episódios
                    </h2>
                    <button 
                        onClick={() => setShowBunnyHelp(!showBunnyHelp)}
                        className="text-xs text-purple-300 flex items-center gap-1 hover:text-white transition"
                    >
                        <HelpCircle size={14} />
                        Como usar Bunny?
                    </button>
                </div>

                {showBunnyHelp && (
                    <div className="bg-purple-950/50 p-4 rounded-lg border border-purple-500/30 mb-4 text-xs text-purple-200 leading-relaxed animate-fade-in">
                        <h3 className="font-bold text-white mb-2">Como pegar o link na Bunny.net:</h3>
                        <ol className="list-decimal list-inside space-y-1 opacity-90">
                            <li>Vá em <strong>Stream</strong> {'>'} Add Video Library.</li>
                            <li>Faça upload do seu episódio.</li>
                            <li>Clique no vídeo e copie a <strong>Direct Play URL</strong>.</li>
                            <li>O link deve terminar em <code className="bg-black/30 px-1 rounded text-purple-300">.m3u8</code></li>
                        </ol>
                    </div>
                )}
                
                <div className="mb-4">
                    <label className="block text-xs font-medium text-zinc-400 mb-1">Selecione o Anime para editar</label>
                    <select 
                        value={selectedAnimeSlug}
                        onChange={(e) => setSelectedAnimeSlug(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-sm"
                    >
                        <option value="">Selecione...</option>
                        {animes.map(a => (
                            <option key={a.id} value={a.slug}>{a.titulo}</option>
                        ))}
                    </select>
                </div>

                {selectedAnimeSlug && (
                    <>
                        <div className="flex mb-4 bg-zinc-950 rounded p-1 border border-zinc-700">
                            <button 
                                onClick={() => setEpMode('single')}
                                className={`flex-1 text-xs py-1 rounded transition ${epMode === 'single' ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'}`}
                            >
                                Individual
                            </button>
                            <button 
                                onClick={() => setEpMode('bulk')}
                                className={`flex-1 text-xs py-1 rounded transition ${epMode === 'bulk' ? 'bg-purple-600 text-white' : 'text-zinc-400 hover:text-white'}`}
                            >
                                Em Massa
                            </button>
                        </div>

                        {epMode === 'single' ? (
                            <form onSubmit={handleAddEpisodeSingle} className="space-y-3">
                                <div className="flex gap-2">
                                    <div className="w-1/3">
                                        <label className="block text-xs font-medium text-zinc-400 mb-1">Nº Ep</label>
                                        <input 
                                            type="number" 
                                            value={epNumber}
                                            onChange={(e) => setEpNumber(Number(e.target.value))}
                                            className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-sm"
                                        />
                                    </div>
                                    <div className="flex-1">
                                        <label className="block text-xs font-medium text-zinc-400 mb-1">Link (Bunny .m3u8 / Drive / MP4)</label>
                                        <input 
                                            value={epUrl}
                                            onChange={(e) => setEpUrl(e.target.value)}
                                            placeholder="https://vz-xxxx.b-cdn.net/.../playlist.m3u8"
                                            className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-sm"
                                        />
                                    </div>
                                </div>
                                <button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 rounded text-sm transition">
                                    Salvar Episódio
                                </button>
                            </form>
                        ) : (
                            <form onSubmit={handleAddEpisodeBulk} className="space-y-3">
                                <div>
                                    <label className="block text-xs font-medium text-zinc-400 mb-1">Começar contagem do Nº:</label>
                                    <input 
                                        type="number" 
                                        value={bulkStartNum}
                                        onChange={(e) => setBulkStartNum(Number(e.target.value))}
                                        className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-sm"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-zinc-400 mb-1">Links (Um por linha)</label>
                                    <textarea 
                                        value={bulkText}
                                        onChange={(e) => setBulkText(e.target.value)}
                                        rows={6}
                                        placeholder={`https://vz-xxxx.b-cdn.net/.../playlist.m3u8\nhttps://vz-yyyy.b-cdn.net/.../playlist.m3u8`}
                                        className="w-full bg-zinc-950 border border-zinc-700 rounded p-2 text-white text-xs font-mono"
                                    />
                                </div>
                                <button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 rounded text-sm transition">
                                    Importar Lista
                                </button>
                            </form>
                        )}

                        {/* Lista de Episódios Atuais */}
                        {selectedAnime && selectedAnime.episodiosList && (
                            <div className="mt-4 max-h-40 overflow-y-auto border border-zinc-800 rounded bg-zinc-950 p-2 custom-scrollbar">
                                <p className="text-xs text-zinc-500 mb-2 sticky top-0 bg-zinc-950 font-bold">Episódios Atuais ({selectedAnime.episodiosList.length})</p>
                                {selectedAnime.episodiosList.map(ep => (
                                    <div key={ep.id} className="flex justify-between items-center text-xs text-zinc-300 py-1 border-b border-zinc-900 last:border-0">
                                        <div className="truncate max-w-[180px]">
                                            <span className="font-bold text-purple-400 mr-2">{ep.number}</span>
                                            <span className="opacity-70">{ep.url}</span>
                                        </div>
                                        <button 
                                            type="button"
                                            onClick={() => handleDeleteEpisode(selectedAnime.slug, ep.id)}
                                            className="text-red-500 hover:text-red-300 px-2"
                                        >
                                            Excluir
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* LISTAGEM GERAL */}
            <div className="bg-zinc-900 rounded-xl border border-zinc-800 overflow-hidden">
                <div className="p-4 border-b border-zinc-800 bg-zinc-800/50 flex justify-between items-center">
                     <h2 className="font-bold text-white flex items-center gap-2">
                        <Film size={18} />
                        Animes Cadastrados ({animes.length})
                     </h2>
                     <button onClick={refreshList} className="text-xs text-blue-400 hover:text-blue-300">Atualizar Lista</button>
                </div>
                <div className="divide-y divide-zinc-800 max-h-[50vh] overflow-y-auto custom-scrollbar">
                    {animes.length === 0 ? (
                        <div className="p-12 text-center text-zinc-500 flex flex-col items-center">
                            <Film size={48} className="mb-4 opacity-20" />
                            <p>Nenhum anime no banco de dados.</p>
                        </div>
                    ) : (
                        animes.map(anime => (
                            <div key={anime.id} className="p-4 flex items-center justify-between hover:bg-zinc-800/50 transition group">
                                <div className="flex items-center gap-4">
                                    <img src={anime.imagem} alt="" className="w-12 h-16 object-cover rounded bg-zinc-800 shadow-lg" />
                                    <div>
                                        <h3 className="font-bold text-white group-hover:text-blue-400 transition">{anime.titulo}</h3>
                                        <p className="text-xs text-zinc-400">{anime.categoria} • {anime.episodiosList?.length || anime.episodios} eps</p>
                                        <div className="flex gap-2 mt-1">
                                            <span className="text-[10px] font-mono text-zinc-600 bg-zinc-950 px-1 rounded">{anime.slug}</span>
                                            {anime.providerId && (
                                                <span className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                                    anime.providerId === 'manual-drive' ? 'bg-purple-900/30 text-purple-300 border-purple-900' :
                                                    anime.providerId === 'animefire' ? 'bg-blue-900/30 text-blue-300 border-blue-900' :
                                                    anime.providerId === 'manual-smart' ? 'bg-green-900/30 text-green-300 border-green-900' :
                                                    'bg-zinc-800 text-zinc-400 border-zinc-700'
                                                }`}>
                                                    {anime.providerId}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <button 
                                        onClick={() => {
                                            setSelectedAnimeSlug(anime.slug);
                                        }}
                                        className="p-2 text-zinc-500 hover:text-purple-400 hover:bg-purple-500/10 rounded-lg transition"
                                        title="Gerenciar Episódios"
                                    >
                                        <HardDrive size={18} />
                                    </button>
                                    <button 
                                        onClick={() => handleDelete(anime.id)}
                                        className="p-2 text-zinc-500 hover:text-red-500 hover:bg-red-500/10 rounded-lg transition"
                                        title="Excluir Anime"
                                    >
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        </div>
      </div>
    </main>
  );
};
