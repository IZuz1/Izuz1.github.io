import React, { useState, useEffect, useRef, useMemo } from 'react';
import { 
  Globe, Cpu, TrendingUp, Rocket, Landmark, Leaf, Flame, HeartPulse, 
  Search, Settings, RefreshCw, Languages, AlertTriangle, CheckCircle, 
  Download, ExternalLink, Calendar, ArrowUpDown, Share2, Key, Database,
  ArrowRight, Info, Check, HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GDeltArticle, SearchConfig, UserConfig, TopicPreset } from '../types';
import { TOPIC_PRESETS, OFFLINE_BACKUP_NEWS } from '../data/presets';

export default function GDeltDashboard() {
  // Articles state
  const [articles, setArticles] = useState<GDeltArticle[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorString, setErrorString] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(false);
  
  // Custom query text
  const [customQuery, setCustomQuery] = useState<string>('');
  const [selectedPresetId, setSelectedPresetId] = useState<string>('headlines');
  
  // Search parameters state
  const [searchParams, setSearchParams] = useState<SearchConfig>({
    query: TOPIC_PRESETS[0].query,
    maxRecords: 15,
    sort: 'DateDesc',
    themeFilter: ''
  });

  // Client configuration (stored in LocalStorage)
  const [userConfig, setUserConfig] = useState<UserConfig>(() => {
    const saved = localStorage.getItem('gdelt_tracker_config');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // use default
      }
    }
    return {
      githubPagesMode: false,
      corsProxyUrl: 'https://api.allorigins.win/raw?url=',
      clientGeminiApiKey: '',
      autoTranslate: true
    };
  });

  // Save config on edit
  useEffect(() => {
    localStorage.setItem('gdelt_tracker_config', JSON.stringify(userConfig));
  }, [userConfig]);

  // Translation statuses
  const [translatingAll, setTranslatingAll] = useState<boolean>(false);
  const [translationStats, setTranslationStats] = useState({ total: 0, translated: 0 });

  // UI States
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [localSearchTerm, setLocalSearchTerm] = useState<string>(''); // Filters current translations in view
  const [activeTab, setActiveTab] = useState<'feed' | 'analytics'>('feed');
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);
  const [autoRefreshInterval, setAutoRefreshInterval] = useState<number>(0); // in minutes, 0 = off

  // Load initial feeds on mount
  useEffect(() => {
    fetchNews();
  }, [searchParams]);

  // Auto-refresh interval handler
  useEffect(() => {
    if (autoRefreshInterval <= 0) return;
    const intervalMs = autoRefreshInterval * 60 * 1000;
    const timer = setInterval(() => {
      fetchNews();
    }, intervalMs);
    return () => clearInterval(timer);
  }, [searchParams, autoRefreshInterval]);

  // Preset button tap action
  const selectPreset = (preset: TopicPreset) => {
    setSelectedPresetId(preset.id);
    setCustomQuery(preset.query);
    setSearchParams(prev => ({
      ...prev,
      query: preset.query
    }));
  };

  // Custom search submission
  const handleCustomSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim()) return;
    setSelectedPresetId('custom');
    setSearchParams(prev => ({
      ...prev,
      query: customQuery
    }));
  };

  // Format Seen Date helper
  const formatSeenDate = (dateStr: string) => {
    if (!dateStr || dateStr.length < 15) return dateStr || 'Неизвестно';
    try {
      // GDELT returns e.g. "2026 06 21 T 14 21 00 Z" -> "20260621T142100Z"
      const year = dateStr.slice(0, 4);
      const month = dateStr.slice(4, 6);
      const day = dateStr.slice(6, 8);
      const hour = dateStr.slice(9, 11);
      const minute = dateStr.slice(11, 13);
      
      const newsDate = new Date(`${year}-${month}-${day}T${hour}:${minute}:00Z`);
      if (isNaN(newsDate.getTime())) return dateStr;

      // Local time formatting helper
      return newsDate.toLocaleString('ru-RU', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZoneName: 'short'
      });
    } catch {
      return dateStr;
    }
  };

  // GDELT Live feed loader
  const fetchNews = async () => {
    setLoading(true);
    setErrorString(null);
    try {
      let data: any = null;
      const completeQuery = searchParams.query;
      
      if (userConfig.githubPagesMode) {
        // Direct Client Fetch via CORS Proxy
        const rawGdeltUrl = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(completeQuery)}&mode=ArtList&format=json&maxrecords=${searchParams.maxRecords}&sort=${searchParams.sort}`;
        const proxyUrl = `${userConfig.corsProxyUrl}${encodeURIComponent(rawGdeltUrl)}`;
        
        console.log(`GitHub Pages Mode: Fetching via CORS proxy: ${proxyUrl}`);
        const response = await fetch(proxyUrl);
        if (!response.ok) {
          throw new Error(`CORS Proxy вернул статус ${response.status}`);
        }
        data = await response.json();
      } else {
        // Secure Server-side Proxy Fetch (Default)
        const serverUrl = `/api/gdelt?query=${encodeURIComponent(completeQuery)}&maxrecords=${searchParams.maxRecords}&sort=${searchParams.sort}`;
        const response = await fetch(serverUrl);
        if (!response.ok) {
          let errMsg = `Ошибка сервера (${response.status})`;
          try {
            const errJson = await response.json();
            if (errJson && errJson.error) {
              errMsg = errJson.error;
            }
          } catch {}
          throw new Error(errMsg);
        }
        data = await response.json();
      }

      if (data && data.articles) {
        // Map GDELT articles into our unified reactive interface
        const parsedArticles = data.articles.map((art: any) => ({
          title: art.title || 'No Title Available',
          url: art.url || '#',
          seendate: art.seendate || '',
          domain: art.domain || 'unknown.com',
          language: art.language || 'English',
          sourcecountry: art.sourcecountry || 'Global',
          socialimage: art.socialimage || undefined,
          translationStatus: 'untranslated',
          translatedTitle: undefined
        }));
        
        setArticles(parsedArticles);
        setDemoMode(false);
        setLastRefreshed(new Date());
        
        if (data.warning) {
          setErrorString(`Предупреждение GDELT: ${data.warning}`);
        }
        
        // Auto-trigger full translation if enabled
        if (userConfig.autoTranslate && parsedArticles.length > 0) {
          translateBatch(parsedArticles);
        }
      } else {
        // No articles found or different structure. Auto-fallback to local backup.
        console.warn("Unexpected GDELT format or no articles. Result:", data);
        const backup = fallbackPayload();
        setArticles(backup);
        setDemoMode(true);
        setLastRefreshed(new Date());
        
        let warningText = "В ответе от GDELT не обнаружено подходящих статей.";
        if (data && data.warning) {
          warningText = data.warning;
        }
        setErrorString(`Проблема с GDELT API (${warningText}). Автоматически загружена демонстрационная офлайн-лента.`);
        
        if (userConfig.autoTranslate) {
          translateBatch(backup);
        }
      }
    } catch (e: any) {
      console.error("GDELT fetch error:", e);
      // Auto-fallback to local backup to survive loading blocks.
      const backup = fallbackPayload();
      setArticles(backup);
      setDemoMode(true);
      setLastRefreshed(new Date());
      setErrorString(`Не удалось загрузить живую ленту GDELT API: ${e.message}. Автоматически загружена демонстрационная офлайн-лента.`);
      
      if (userConfig.autoTranslate) {
        translateBatch(backup);
      }
    } finally {
      setLoading(false);
    }
  };

  // Explicit helper to boot demo mode on demand
  const handleLoadDemoNews = () => {
    const backup = fallbackPayload();
    setArticles(backup);
    setDemoMode(true);
    setErrorString(null);
    setLastRefreshed(new Date());
    if (userConfig.autoTranslate) {
      translateBatch(backup);
    }
  };

  // Local static fallback loader to survive offline / heavy rate-limits
  const fallbackPayload = () => {
    return OFFLINE_BACKUP_NEWS.map(art => ({
      ...art,
      translationStatus: 'untranslated' as const,
      translatedTitle: undefined
    }));
  };

  // Translate a batch of articles
  const translateBatch = async (targetArticles: GDeltArticle[]) => {
    if (translatingAll) return;
    setTranslatingAll(true);
    
    // Select ones that are untranslated or failed
    const toTranslate = targetArticles.filter(
      art => art.translationStatus === 'untranslated' || art.translationStatus === 'failed'
    );

    if (toTranslate.length === 0) {
      setTranslatingAll(false);
      return;
    }

    // Set statuses to translating
    setArticles(current => 
      current.map(art => {
        const isTarget = toTranslate.some(t => t.url === art.url);
        return isTarget ? { ...art, translationStatus: 'translating' } : art;
      })
    );

    const titlesToTranslate = toTranslate.map(art => art.title);
    
    try {
      let RussianTranslations: string[] = [];

      if (userConfig.githubPagesMode) {
        // Direct Client-side Translation via pure REST call
        if (!userConfig.clientGeminiApiKey) {
          throw new Error('Ключ API Gemini не настроен для режима GitHub Pages. Введите его в настройках.');
        }

        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${userConfig.clientGeminiApiKey}`;
        const prompt = `Преведи следующий список новостных заголовков на русский язык. Сохрани оригинальный смысл и тон. Верни результат строго в виде JSON массива строк, без пояснений и кода. Списки должны идеально соответствовать по длине и порядку!\n\n${JSON.stringify(titlesToTranslate)}`;
        
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseSchema: {
                type: 'ARRAY',
                items: { type: 'STRING' }
              }
            }
          })
        });

        if (!response.ok) {
          throw new Error(`Google API returned status code ${response.status}`);
        }
        
        const resJson = await response.json();
        const textResult = resJson.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!textResult) throw new Error('Модель вернула пустой ответ');
        RussianTranslations = JSON.parse(textResult.trim());

      } else {
        // Server-side translation proxy (recommended)
        const response = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: titlesToTranslate })
        });

        if (!response.ok) {
          throw new Error(`Сервер перевода вернул код ошибки ${response.status}`);
        }

        const resJson = await response.json();
        RussianTranslations = resJson.translations;
      }

      // Map translations back to local feed state
      setArticles(current => 
        current.map(art => {
          const indexInBatch = toTranslate.findIndex(t => t.url === art.url);
          if (indexInBatch !== -1 && RussianTranslations[indexInBatch]) {
            return {
              ...art,
              translatedTitle: RussianTranslations[indexInBatch],
              translationStatus: 'translated'
            };
          }
          return art;
        })
      );
    } catch (e: any) {
      console.error('Batch translation failure:', e);
      // Mark failed translations
      setArticles(current => 
        current.map(art => {
          const isTarget = toTranslate.some(t => t.url === art.url);
          return isTarget ? { ...art, translationStatus: 'failed' } : art;
        })
      );
    } finally {
      setTranslatingAll(false);
    }
  };

  // Handlers for individual card translation on demand
  const translateSingleArticle = async (articleUrl: string) => {
    // Locate the article
    const target = articles.find(art => art.url === articleUrl);
    if (!target || target.translationStatus === 'translating') return;

    setArticles(current => 
      current.map(art => art.url === articleUrl ? { ...art, translationStatus: 'translating' } : art)
    );

    try {
      let rTranslation = '';

      if (userConfig.githubPagesMode) {
        if (!userConfig.clientGeminiApiKey) {
          throw new Error('Ключ API Gemini не настроен. Пожалуйста укажите ключ в панели настроек.');
        }
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${userConfig.clientGeminiApiKey}`;
        const prompt = `Переведи этот заголовок новости на русский язык. Верни только переведенную строку без кавычек и форматирования:\n\n"${target.title}"`;
        
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }]
          })
        });

        if (!response.ok) throw new Error(`Google API status ${response.status}`);
        const resJson = await response.json();
        rTranslation = resJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
      } else {
        const response = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ texts: [target.title] })
        });
        if (!response.ok) throw new Error(`Status ${response.status}`);
        const resJson = await response.json();
        rTranslation = resJson.translations?.[0] || '';
      }

      if (rTranslation) {
        setArticles(current => 
          current.map(art => art.url === articleUrl ? { 
            ...art, 
            translatedTitle: rTranslation, 
            translationStatus: 'translated' 
          } : art)
        );
      } else {
        throw new Error('Получен пустой перевод');
      }
    } catch (e: any) {
      console.error('Single translate error:', e);
      setArticles(current => 
        current.map(art => art.url === articleUrl ? { ...art, translationStatus: 'failed' } : art)
      );
    }
  };

  // Local Search & Filter logic on current list
  const filteredArticles = useMemo(() => {
    if (!localSearchTerm.trim()) return articles;
    const term = localSearchTerm.toLowerCase();
    return articles.filter(art => 
      art.title.toLowerCase().includes(term) ||
      (art.translatedTitle && art.translatedTitle.toLowerCase().includes(term)) ||
      art.domain.toLowerCase().includes(term) ||
      art.sourcecountry.toLowerCase().includes(term)
    );
  }, [articles, localSearchTerm]);

  // Calculations for news stats
  const sourceStats = useMemo(() => {
    const counts: { [key: string]: number } = {};
    articles.forEach(art => {
      counts[art.domain] = (counts[art.domain] || 0) + 1;
    });
    // Convert to array and sort
    return Object.entries(counts)
      .map(([domain, count]) => ({ domain, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  }, [articles]);

  const countryStats = useMemo(() => {
    const counts: { [key: string]: number } = {};
    articles.forEach(art => {
      counts[art.sourcecountry] = (counts[art.sourcecountry] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [articles]);

  // Calculate local translated vs total stats
  const currentTranslationCount = useMemo(() => {
    const translated = articles.filter(a => a.translationStatus === 'translated').length;
    return {
      translated,
      total: articles.length
    };
  }, [articles]);

  // Preset search presets grouped by category
  const groupedPresets = useMemo(() => {
    const categories: { [key: string]: TopicPreset[] } = {
      general: [],
      tech_science: [],
      economy_politics: [],
      crisis: []
    };
    TOPIC_PRESETS.forEach(p => {
      if (categories[p.category]) {
        categories[p.category].push(p);
      }
    });
    return categories;
  }, []);

  // Preset icon renderer component
  const getPresetIcon = (iconName: string, className: string = "w-4 h-4") => {
    switch (iconName) {
      case 'Globe': return <Globe className={className} />;
      case 'Cpu': return <Cpu className={className} />;
      case 'TrendingUp': return <TrendingUp className={className} />;
      case 'Rocket': return <Rocket className={className} />;
      case 'Landmark': return <Landmark className={className} />;
      case 'Leaf': return <Leaf className={className} />;
      case 'Flame': return <Flame className={className} />;
      case 'HeartPulse': return <HeartPulse className={className} />;
      default: return <Globe className={className} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#212529] flex flex-col font-sans selection:bg-neutral-200 selection:text-neutral-800">
      
      {/* Decorative top strip */}
      <div className="h-1 bg-gradient-to-r from-[#0052CC] to-[#00b2fe]" />

      {/* Primary Header */}
      <header className="border-b border-[#DEE2E6] bg-white shadow-sm sticky top-0 z-40 px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          
          {/* Logo Brand */}
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-[#0052CC] rounded flex items-center justify-center text-white font-bold text-xl shadow-sm">
              G
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-[#212529] flex items-center gap-2">
                GDELT News Monitor <span className="text-[10px] px-2 py-0.5 rounded-md bg-green-100 text-green-700 font-bold uppercase tracking-wider">Live</span>
              </h1>
              <p className="text-xs text-[#6C757D] uppercase tracking-wider font-semibold">Глобальный мониторинг событий в реальном времени</p>
            </div>
          </div>

          {/* Quick status controls */}
          <div className="flex items-center gap-3 flex-wrap justify-center">
            {lastRefreshed && (
              <div className="text-right mr-2 hidden md:block">
                <p className="text-[10px] text-[#6C757D] uppercase font-bold tracking-wider m-0">Обновлено</p>
                <p className="text-sm font-mono font-medium text-[#212529] m-0">
                  {lastRefreshed.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                </p>
              </div>
            )}
            
            {/* Auto refresh dropdown */}
            <div className="flex items-center bg-[#F1F3F5] border border-[#DEE2E6] rounded-lg px-3 py-1.5 text-xs">
              <span className="text-[#6C757D] mr-2 font-medium">Автообновление:</span>
              <select 
                value={autoRefreshInterval} 
                onChange={(e) => setAutoRefreshInterval(Number(e.target.value))}
                className="bg-transparent text-[#212529] font-medium focus:outline-none cursor-pointer"
              >
                <option value={0} className="bg-white text-[#212529]">Выкл</option>
                <option value={1} className="bg-white text-[#212529]">1 мин</option>
                <option value={3} className="bg-white text-[#212529]">3 мин</option>
                <option value={5} className="bg-white text-[#212529]">5 мин</option>
              </select>
            </div>

            {/* Manual Refresh Trigger */}
            <button 
              onClick={fetchNews}
              disabled={loading}
              className="p-2 text-[#495057] hover:text-[#212529] bg-white hover:bg-[#F1F3F5] border border-[#DEE2E6] rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-40 hover:cursor-pointer"
              title="Обновить данные GDELT"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#0052CC]' : ''}`} />
            </button>

            {/* Config Toggle Settings BUTTON */}
            <button 
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 border rounded-lg shadow-sm transition-all flex items-center gap-1.5 text-xs font-semibold hover:cursor-pointer ${
                showSettings 
                  ? 'bg-[#E7F0FF] border-[#0052CC] text-[#0052CC]' 
                  : 'bg-white hover:bg-[#F1F3F5] border-[#DEE2E6] text-[#495057]'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Режим / Ключ</span>
            </button>
          </div>
        </div>
      </header>

      {/* Settings Drawer Overlay */}
      <AnimatePresence>
        {showSettings && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="bg-white border-b border-[#DEE2E6] p-6 shadow-md relative z-30 text-[#212529]"
          >
            <div className="max-w-3xl mx-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-[#212529] uppercase tracking-wider flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[#0052CC]" />
                  Параметры деплоя (CORS и Перевод)
                </h3>
                <button 
                  onClick={() => setShowSettings(false)}
                  className="text-[#6C757D] hover:text-[#212529] text-xs font-semibold px-2 py-1 rounded bg-[#F1F3F5] border border-[#DEE2E6] cursor-pointer"
                >
                  Закрыть
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Left block: Host Mode Switcher */}
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs text-[#6C757D] mb-1.5 font-medium">Режим хостинга</label>
                    <div className="grid grid-cols-2 gap-2 bg-[#F1F3F5] p-1 rounded-lg border border-[#DEE2E6]">
                      <button
                        type="button"
                        onClick={() => setUserConfig(prev => ({ ...prev, githubPagesMode: false }))}
                        className={`py-1.5 text-xs rounded-md transition-all font-semibold ${
                          !userConfig.githubPagesMode 
                            ? 'bg-[#0052CC] text-white shadow-sm' 
                            : 'text-[#6C757D] hover:text-[#212529]'
                        }`}
                      >
                        Cloud Run (Встроенный)
                      </button>
                      <button
                        type="button"
                        onClick={() => setUserConfig(prev => ({ ...prev, githubPagesMode: true }))}
                        className={`py-1.5 text-xs rounded-md transition-all font-semibold ${
                          userConfig.githubPagesMode 
                            ? 'bg-[#0052CC] text-white shadow-sm' 
                            : 'text-[#6C757D] hover:text-[#212529]'
                        }`}
                      >
                        GitHub Pages (Статический)
                      </button>
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-[#F8F9FA] border border-[#DEE2E6] text-xs text-[#6C757D] space-y-2">
                    {!userConfig.githubPagesMode ? (
                      <p>
                        <strong className="text-[#212529]">Режим Cloud Run:</strong> Использует безопасный встроенный Node-сервер для запросов GDELT без CORS-блокировок и переводит через Gemini API на стороне сервера.
                      </p>
                    ) : (
                      <p>
                        <strong className="text-[#212529]">Режим GitHub Pages:</strong> Полностью на стороне клиента. Так как GDELT не поддерживает CORS, а API Gemini требует безопасного хранения, запросы идут через прокси, а для переводов нужен личный ключ.
                      </p>
                    )}
                  </div>
                </div>

                {/* Right block: API and Keys Customization */}
                <div className="space-y-4">
                  {userConfig.githubPagesMode && (
                    <motion.div 
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="space-y-3"
                    >
                      <div>
                        <label className="text-xs text-[#495057] font-semibold flex items-center gap-1.5 mb-1">
                          <Key className="w-3.5 h-3.5 text-[#6C757D]" />
                          Личный API-ключ Gemini
                        </label>
                        <input
                          type="password"
                          value={userConfig.clientGeminiApiKey}
                          onChange={(e) => setUserConfig(prev => ({ ...prev, clientGeminiApiKey: e.target.value }))}
                          placeholder="AIzaSy..."
                          className="w-full bg-[#F8F9FA] border border-[#DEE2E6] focus:border-[#0052CC] rounded-lg py-1.5 px-3 text-xs text-[#212529] placeholder-neutral-400 outline-none transition-all font-mono"
                        />
                        <span className="text-[10px] text-[#868e96] block mt-1">
                          Ваш ключ остаётся в памяти браузера (LocalStorage) и не передается третьим лицам.
                        </span>
                      </div>

                      <div>
                        <label className="text-xs text-[#495057] font-semibold block mb-1">CORS-Прокси URL</label>
                        <input
                          type="text"
                          value={userConfig.corsProxyUrl}
                          onChange={(e) => setUserConfig(prev => ({ ...prev, corsProxyUrl: e.target.value }))}
                          className="w-full bg-[#F8F9FA] border border-[#DEE2E6] focus:border-[#0052CC] rounded-lg py-1.5 px-3 text-xs text-[#212529] outline-none transition-all font-mono"
                        />
                      </div>
                    </motion.div>
                  )}

                  <div className="flex items-center justify-between p-3 rounded bg-[#F8F9FA] border border-[#DEE2E6] mt-2">
                    <span className="text-xs text-[#212529] font-medium">Автоматически переводить новости</span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={userConfig.autoTranslate} 
                        onChange={(e) => setUserConfig(prev => ({ ...prev, autoTranslate: e.target.checked }))}
                        className="sr-only peer" 
                      />
                      <div className="w-9 h-5 bg-[#DEE2E6] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#6C757D] after:border-[#DEE2E6] after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[#0052CC] peer-checked:after:bg-white"></div>
                    </label>
                  </div>
                </div>

              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Workspace */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Left column: Controls, Presets and Quick Metrics */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Query Builder Block */}
          <div className="bg-white border border-[#DEE2E6] rounded-xl p-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#ADB5BD] mb-3 flex items-center justify-between">
              <span>Запросы и фильтры GDELT</span>
              <HelpCircle className="w-3.5 h-3.5 text-[#6C757D] hover:text-[#212529] cursor-pointer" title="GDELT использует булевы операторы: AND, OR, скобки, и ключевые слова в кавычках." />
            </h3>

            <form onSubmit={handleCustomSearch} className="space-y-3">
              <div className="relative">
                <textarea
                  value={customQuery}
                  onChange={(e) => setCustomQuery(e.target.value)}
                  placeholder="Нажмите пресет ниже или введите кастомный..."
                  rows={3}
                  className="w-full bg-[#F8F9FA] border border-[#DEE2E6] hover:border-[#ADB5BD] focus:border-[#0052CC] rounded-lg py-2 pl-3 pr-8 text-xs text-[#212529] placeholder-neutral-400 outline-none transition-all resize-none font-mono"
                />
                <button 
                  type="submit"
                  className="absolute bottom-2.5 right-2 p-1.5 bg-[#0052CC] hover:bg-[#0043A4] rounded-md text-white transition-all active:scale-90 hover:cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Adjust limit and sorting inside form */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-[#6C757D] mb-1 font-mono uppercase font-bold">Лимит записей</label>
                  <select
                    value={searchParams.maxRecords}
                    onChange={(e) => setSearchParams(prev => ({ ...prev, maxRecords: Number(e.target.value) }))}
                    className="w-full bg-white border border-[#DEE2E6] text-[#212529] font-medium text-xs rounded-md py-1 px-2 focus:outline-none focus:border-[#0052CC]"
                  >
                    <option value={10}>10 записей</option>
                    <option value={15}>15 записей</option>
                    <option value={25}>25 записей</option>
                    <option value={40}>40 записей</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] text-[#6C757D] mb-1 font-mono uppercase font-bold">Сортировка</label>
                  <select
                    value={searchParams.sort}
                    onChange={(e) => setSearchParams(prev => ({ ...prev, sort: e.target.value as any }))}
                    className="w-full bg-white border border-[#DEE2E6] text-[#212529] font-medium text-xs rounded-md py-1 px-2 focus:outline-none focus:border-[#0052CC]"
                  >
                    <option value="DateDesc">Свежие</option>
                    <option value="Date">Старые</option>
                  </select>
                </div>
              </div>

            </form>
          </div>

          {/* Preset Buttons grouped visually */}
          <div className="bg-white border border-[#DEE2E6] rounded-xl p-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#ADB5BD] mb-3 block">Быстрые Темы</h3>
            
            <div className="space-y-3">
              <div>
                <span className="text-[10px] text-[#6C757D] block mb-1.5 font-bold uppercase tracking-wider font-mono">Глобальные</span>
                <div className="flex flex-col gap-1.5">
                  {groupedPresets.general.map(p => (
                    <button
                      key={p.id}
                      onClick={() => selectPreset(p)}
                      className={`w-full flex items-center justify-between text-left p-2 rounded-lg text-xs font-semibold transition-all hover:cursor-pointer ${
                        selectedPresetId === p.id 
                          ? 'bg-[#E7F0FF] border-l-2 border-[#0052CC] text-[#0052CC]' 
                          : 'hover:bg-[#F1F3F5] text-[#495057]'
                      }`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        {getPresetIcon(p.iconName, `w-4 h-4 shrink-0 ${selectedPresetId === p.id ? 'text-[#0052CC]' : 'text-[#6C757D]'}`)}
                        <span className="truncate">{p.label}</span>
                      </div>
                      <span className="text-[10px] text-[#6C757D] font-mono">▸</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-[#6C757D] block mb-1.5 font-bold uppercase tracking-wider font-mono">Наука и инновации</span>
                <div className="flex flex-col gap-1.5">
                  {groupedPresets.tech_science.map(p => (
                    <button
                      key={p.id}
                      onClick={() => selectPreset(p)}
                      className={`w-full flex items-center justify-between text-left p-2 rounded-lg text-xs font-semibold transition-all hover:cursor-pointer ${
                        selectedPresetId === p.id 
                          ? 'bg-[#E7F0FF] border-l-2 border-[#0052CC] text-[#0052CC]' 
                          : 'hover:bg-[#F1F3F5] text-[#495057]'
                      }`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        {getPresetIcon(p.iconName, `w-4 h-4 shrink-0 ${selectedPresetId === p.id ? 'text-[#0052CC]' : 'text-[#6C757D]'}`)}
                        <span className="truncate">{p.label}</span>
                      </div>
                      <span className="text-[10px] text-[#6C757D] font-mono">▸</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-[#6C757D] block mb-1.5 font-bold uppercase tracking-wider font-mono">Экономика и власть</span>
                <div className="flex flex-col gap-1.5">
                  {groupedPresets.economy_politics.map(p => (
                    <button
                      key={p.id}
                      onClick={() => selectPreset(p)}
                      className={`w-full flex items-center justify-between text-left p-2 rounded-lg text-xs font-semibold transition-all hover:cursor-pointer ${
                        selectedPresetId === p.id 
                          ? 'bg-[#E7F0FF] border-l-2 border-[#0052CC] text-[#0052CC]' 
                          : 'hover:bg-[#F1F3F5] text-[#495057]'
                      }`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        {getPresetIcon(p.iconName, `w-4 h-4 shrink-0 ${selectedPresetId === p.id ? 'text-[#0052CC]' : 'text-[#6C757D]'}`)}
                        <span className="truncate">{p.label}</span>
                      </div>
                      <span className="text-[10px] text-[#6C757D] font-mono">▸</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="text-[10px] text-[#6C757D] block mb-1.5 font-bold uppercase tracking-wider font-mono">Кризисы и бедствия</span>
                <div className="flex flex-col gap-1.5">
                  {groupedPresets.crisis.map(p => (
                    <button
                      key={p.id}
                      onClick={() => selectPreset(p)}
                      className={`w-full flex items-center justify-between text-left p-2 rounded-lg text-xs font-semibold transition-all hover:cursor-pointer ${
                        selectedPresetId === p.id 
                          ? 'bg-[#E7F0FF] border-l-2 border-[#0052CC] text-[#0052CC]' 
                          : 'hover:bg-[#F1F3F5] text-[#495057]'
                      }`}
                    >
                      <div className="flex items-center gap-2 overflow-hidden">
                        {getPresetIcon(p.iconName, `w-4 h-4 shrink-0 ${selectedPresetId === p.id ? 'text-[#0052CC]' : 'text-[#6C757D]'}`)}
                        <span className="truncate">{p.label}</span>
                      </div>
                      <span className="text-[10px] text-[#6C757D] font-mono">▸</span>
                    </button>
                  ))}
                </div>
              </div>

            </div>
          </div>

          {/* Translation Status Info */}
          <div className="bg-white border border-[#DEE2E6] rounded-xl p-4 shadow-sm">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#ADB5BD] mb-3 block">Статистика переводов</h3>
            
            <div className="space-y-3">
              <div className="flex justify-between text-xs items-center font-medium">
                <span className="text-[#6C757D]">Переведено:</span>
                <span className="font-mono font-bold text-[#0052CC]">{currentTranslationCount.translated} / {currentTranslationCount.total}</span>
              </div>
              
              {/* Progress bar */}
              <div className="w-full bg-[#E9ECEF] rounded-full h-1.5 overflow-hidden">
                <div 
                  className="bg-gradient-to-r from-[#0052CC] to-[#00b2fe] h-1.5 transition-all duration-500"
                  style={{ width: `${(currentTranslationCount.translated / (currentTranslationCount.total || 1)) * 100}%` }}
                />
              </div>

              <div className="pt-2">
                <button
                  onClick={() => translateBatch(articles)}
                  disabled={translatingAll || articles.length === 0}
                  className="w-full text-center py-2 bg-[#F8F9FA] border border-[#DEE2E6] hover:bg-[#F1F3F5] text-[#212529] text-xs font-bold rounded-lg shadow-sm transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 hover:cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5 text-[#0052CC]" />
                  <span>{translatingAll ? 'Перевод...' : 'Перевести все'}</span>
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* Right column: Primary Feed, Local Filter and Articles grid */}
        <div className="lg:col-span-3 space-y-6">
          
          {/* Quick Alert on GDELT availability */}
          {errorString && articles.length > 0 && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-amber-900 flex items-start gap-3 text-xs shadow-sm"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 animate-bounce" />
              <div>
                <p className="font-bold text-amber-800">Примечание к подключению</p>
                <p>{errorString}</p>
              </div>
            </motion.div>
          )}

          {/* Demo mode alert banner */}
          {demoMode && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#E7F0FF] border border-[#0052CC]/20 p-4 rounded-xl text-[#0052CC] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs shadow-sm"
            >
              <div className="flex items-center gap-2.5">
                <Info className="w-4 h-4 shrink-0 text-[#0052CC]" />
                <div>
                  <p className="font-bold">Отображаются демонстрационные офлайн-новости</p>
                  <p className="text-[#6C757D] text-[11px] mt-0.5">Портал GDELT вернул ошибку лимита. Вы просматриваете сохраненный демонстрационный набор.</p>
                </div>
              </div>
              <button
                onClick={() => fetchNews()}
                className="px-3 py-1.5 bg-[#0052CC] hover:bg-[#0747A6] text-white font-bold rounded-md transition-all text-[11px] hover:cursor-pointer shadow flex items-center gap-1 shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                Живой GDELT
              </button>
            </motion.div>
          )}

          {/* Local search filtering bar */}
          <div className="bg-white border border-[#DEE2E6] rounded-xl p-3 flex flex-col md:flex-row gap-3 items-center justify-between shadow-sm">
            
            <div className="relative w-full md:w-96">
              <input
                type="text"
                placeholder="Фильтр новостей по заголовку / стране / домену..."
                value={localSearchTerm}
                onChange={(e) => setLocalSearchTerm(e.target.value)}
                className="w-full bg-[#F8F9FA] border border-[#DEE2E6] focus:border-[#0052CC] rounded-lg pl-8 pr-3 py-1.5 text-xs text-[#212529] placeholder-neutral-400 outline-none transition-all"
              />
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="flex items-center gap-3 self-end md:self-auto">
              <span className="text-xs text-[#6C757D] font-medium">Показано: <strong className="font-mono text-[#212529]">{filteredArticles.length}</strong></span>
              
              <button 
                onClick={() => {
                  setLocalSearchTerm('');
                  fetchNews();
                }}
                className="text-xs py-1.5 px-3 bg-white border border-[#DEE2E6] hover:bg-[#F1F3F5] text-[#495057] rounded font-semibold flex items-center gap-1.5 hover:cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Сброс
              </button>
            </div>
          </div>

          {/* Interactive tabs */}
          <div className="flex border border-[#DEE2E6] gap-1 bg-white p-1 rounded-xl shadow-sm">
            <button
              onClick={() => setActiveTab('feed')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all hover:cursor-pointer ${
                activeTab === 'feed'
                  ? 'bg-[#F1F3F5] text-[#212529] border border-[#DEE2E6] shadow-inner'
                  : 'text-[#6C757D] hover:text-[#212529] hover:bg-[#F8F9FA]'
              }`}
            >
              Новостная лента
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all hover:cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-[#F1F3F5] text-[#212529] border border-[#DEE2E6] shadow-inner'
                  : 'text-[#6C757D] hover:text-[#212529] hover:bg-[#F8F9FA]'
              }`}
            >
              Аналитика по источникам
            </button>
          </div>

          {/* TAB 1: News feed view */}
          {activeTab === 'feed' && (
            <div className="space-y-4">
              {loading && articles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white border border-[#DEE2E6] rounded-2xl shadow-sm">
                  <RefreshCw className="w-8 h-8 text-[#0052CC] animate-spin mb-4" />
                  <p className="text-sm font-bold text-[#212529]">Загрузка живой ленты GDELT...</p>
                  <p className="text-xs text-[#6C757D] mt-1">Обычно это занимает несколько секунд благодаря прокси-серверу.</p>
                </div>
              ) : articles.length === 0 && errorString ? (
                <div className="flex flex-col items-center justify-center py-16 bg-white border border-[#DEE2E6] rounded-2xl shadow-sm text-center px-6 space-y-4">
                  <div className="p-3 bg-red-50 rounded-full text-red-500">
                    <AlertTriangle className="w-8 h-8 shrink-0" />
                  </div>
                  <div className="max-w-md space-y-2">
                    <p className="text-base font-bold text-[#212529]">Сбой при загрузке новостей GDELT</p>
                    <p className="text-xs text-[#6C757D] leading-relaxed">
                      Сервер GDELT API часто возвращает лимит запросов (429) или недоступность. Выгрузите демонстрационную полнофункциональную ленту новостей для проверки проекта.
                    </p>
                    <p className="text-xs text-red-500 font-medium bg-red-50/50 p-2 rounded border border-red-100/50 break-all">
                      {errorString}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <button
                      onClick={handleLoadDemoNews}
                      className="px-4 py-2 bg-[#0052CC] hover:bg-[#0747A6] text-white text-xs font-bold rounded-lg shadow transition-all hover:cursor-pointer flex items-center gap-1.5"
                    >
                      <Database className="w-3.5 h-3.5" />
                      Запустить демо-новости
                    </button>
                    <button
                      onClick={() => fetchNews()}
                      className="px-4 py-2 bg-white border border-[#DEE2E6] hover:bg-[#F1F3F5] text-[#212529] text-xs font-bold rounded-lg shadow-sm transition-all hover:cursor-pointer flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Повторить попытку
                    </button>
                  </div>
                </div>
              ) : filteredArticles.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white border border-[#DEE2E6] rounded-2xl shadow-sm text-center px-4">
                  <Info className="w-8 h-8 text-[#6C757D] mb-2" />
                  <p className="text-sm font-bold text-[#212529]">Нет новостей по вашему фильтру во входящей ленте</p>
                  <p className="text-xs text-[#6C757D] mt-1">Попробуйте ввести другой фильтр или обновить GDELT.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredArticles.map((art, index) => (
                    <motion.div
                      key={`${art.url}-${index}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: Math.min(index * 0.05, 0.5) }}
                      className="bg-white border border-[#DEE2E6] p-5 rounded-xl flex flex-col justify-between gap-4 hover:shadow-md hover:border-[#ADB5BD] transition-all relative group shadow-sm text-[#212529]"
                    >
                      {/* Social Image card decoration if present */}
                      {art.socialimage && (
                        <div className="w-full h-32 overflow-hidden rounded-lg bg-[#F8F9FA] border border-[#DEE2E6] relative">
                          <img 
                            src={art.socialimage} 
                            alt={art.title} 
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                            onError={(e) => {
                              // Hide image on error to prevent broken icons
                              const target = e.target as HTMLElement;
                              target.style.display = 'none';
                            }}
                          />
                          <div className="absolute top-2 left-2 px-2 py-0.5 text-[9px] font-mono bg-[#212529]/80 backdrop-blur text-white rounded uppercase">
                            {art.domain}
                          </div>
                        </div>
                      )}

                      <div className="space-y-3">
                        {/* Domain, Country, Time row */}
                        <div className="flex items-center justify-between text-[10px] text-[#6C757D] font-mono">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="px-2 py-0.5 bg-[#E7F0FF] text-[#0052CC] rounded font-bold uppercase tracking-wider">
                              {art.domain}
                            </span>
                            {art.sourcecountry && art.sourcecountry !== 'Global' && (
                              <span className="px-2 py-0.5 bg-[#F8F9FA] text-[#6C757D] rounded border border-[#DEE2E6]">
                                🏳️ {art.sourcecountry}
                              </span>
                            )}
                          </div>
                          <span className="text-[#6C757D]">
                            {formatSeenDate(art.seendate)}
                          </span>
                        </div>

                        {/* Title block: Original and Translation */}
                        <div className="space-y-2">
                          
                          {/* Russian Translation view */}
                          {art.translationStatus === 'translated' && art.translatedTitle ? (
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-[#0052CC] tracking-wider block uppercase">Перевод</span>
                              <h4 className="text-sm font-bold text-[#212529] leading-snug font-sans tracking-tight">
                                {art.translatedTitle}
                              </h4>
                            </div>
                          ) : art.translationStatus === 'translating' ? (
                            <div className="p-3 bg-[#E7F0FF]/30 border border-[#DEE2E6] rounded-lg space-y-2">
                              <div className="flex items-center gap-2">
                                <RefreshCw className="w-3.5 h-3.5 text-[#0052CC] animate-spin" />
                                <span className="text-xs font-bold text-[#0052CC]">Синхронный перевод GDELT...</span>
                              </div>
                              <div className="h-1.5 bg-[#E9ECEF] rounded overflow-hidden">
                                <div className="bg-[#0052CC] h-1.5 w-1/2 animate-shimmer" />
                              </div>
                            </div>
                          ) : (
                            // Placeholder block if not translated
                            <div className="flex items-center justify-between p-2 rounded-lg bg-[#F8F9FA] border border-[#DEE2E6]">
                              <span className="text-xs text-[#6C757D] italic">Нажмите Перевести, чтобы прочесть на русском</span>
                              <button
                                onClick={() => translateSingleArticle(art.url)}
                                className="text-[10px] font-bold text-[#0052CC] hover:bg-[#E7F0FF] transition-all cursor-pointer px-2 py-1 rounded bg-white border border-[#DEE2E6]"
                              >
                                Перевести
                              </button>
                            </div>
                          )}

                          {/* Original Headline View (Always viewable for comparison) */}
                          <div className="pt-2 border-t border-[#F1F3F5]">
                            <span className="text-[9px] font-mono text-[#6C757D] block uppercase">Английский оригинал</span>
                            <p className="text-xs text-[#495057] leading-normal font-sans group-hover:text-[#212529] transition-all italic">
                              {art.title}
                            </p>
                          </div>

                        </div>
                      </div>

                      {/* Card footer details and operations */}
                      <div className="flex items-center justify-between pt-3 border-t border-[#F1F3F5] text-xs">
                        
                        {/* Status Check badge */}
                        <div className="flex items-center gap-1">
                          {art.translationStatus === 'translated' && (
                            <span className="text-green-600 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider">
                              <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                              ИИ-перевод готов
                            </span>
                          )}
                          {art.translationStatus === 'failed' && (
                            <button
                              onClick={() => translateSingleArticle(art.url)}
                              className="text-amber-600 flex items-center gap-1 hover:text-amber-700 cursor-pointer text-[10px] font-bold"
                            >
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Ошибка. Перевести заново?
                            </button>
                          )}
                        </div>

                        {/* Action parameters */}
                        <div className="flex items-center gap-2">
                          
                          {/* Copy Russian title trigger */}
                          {art.translationStatus === 'translated' && art.translatedTitle && (
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(art.translatedTitle || '');
                                alert('Перевод скопирован в буфер обмена');
                              }}
                              className="p-1 px-2.5 bg-white hover:bg-[#F1F3F5] border border-[#DEE2E6] rounded text-[#495057] hover:text-[#212529] font-semibold transition-all hover:cursor-pointer"
                              title="Скопировать русский перевод"
                            >
                              Копировать
                            </button>
                          )}

                          {/* Original link */}
                          <a 
                            href={art.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="p-1 px-2.5 bg-[#E7F0FF] hover:bg-[#0052CC] text-[#0052CC] hover:text-white border border-[#DEE2E6] rounded flex items-center gap-1 font-semibold transition-all"
                            title="Открыть первоисточник"
                          >
                            <span>Перейти</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>

                    </motion.div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: Source coverage metrics */}
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Domain Distribution block */}
                <div className="bg-white border border-[#DEE2E6] rounded-xl p-4 shadow-sm">
                  <h4 className="text-sm font-bold text-[#212529] mb-3">Главные новостные домены в выборке</h4>
                  <div className="space-y-3">
                    {sourceStats.map(({ domain, count }) => {
                      const percentage = (count / articles.length) * 100;
                      return (
                        <div key={domain} className="space-y-1">
                          <div className="flex justify-between text-xs font-mono">
                            <span className="text-[#495057] font-semibold">{domain}</span>
                            <span className="text-[#6C757D]">{count} новостей ({percentage.toFixed(0)}%)</span>
                          </div>
                          <div className="w-full bg-[#E9ECEF] h-2 rounded-full overflow-hidden">
                            <div 
                              className="bg-[#0052CC] h-2" 
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Country Distribution block */}
                <div className="bg-white border border-[#DEE2E6] rounded-xl p-4 shadow-sm">
                  <h4 className="text-sm font-bold text-[#212529] mb-3">География источников</h4>
                  <div className="space-y-3">
                    {countryStats.map(({ country, count }) => {
                      const percentage = (count / articles.length) * 100;
                      return (
                        <div key={country} className="space-y-1">
                          <div className="flex justify-between text-xs font-mono">
                            <span className="text-[#495057] font-semibold">🌍 {country}</span>
                            <span className="text-[#6C757D]">{count} упоминаний ({percentage.toFixed(0)}%)</span>
                          </div>
                          <div className="w-full bg-[#E9ECEF] h-2 rounded-full overflow-hidden">
                            <div 
                              className="bg-emerald-500 h-2" 
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* Informative tutorial on GDELT schema */}
              <div className="p-4 bg-[#F8F9FA] border border-[#DEE2E6] rounded-xl text-[#495057] text-xs leading-relaxed space-y-2">
                <p className="font-bold text-[#212529]">О проекте GDELT (Global Database of Events, Language, and Tone)</p>
                <p>
                  GDELT аккумулирует публикации мировых СМИ в реальном времени, индексируя сотни тем (Themes), участников (Actors) и анализируя их тональность (Tone). Данный инструмент извлекает самые последние упоминания на основе булевых поисковых фильтров и отправляет их ИИ для перевода.
                </p>
                <p>
                  Поскольку вы запросили поддержку GitHub Pages, при переключении режима вверху в положение <strong className="text-[#0052CC]">GitHub Pages</strong>, веб-сайт полностью сохраняет автономность. Он может быть сбилден в статическую папку <span className="text-neutral-700 font-mono font-semibold">dist/</span> и развернут на хостинге GitHub абсолютно бесплатно.
                </p>
              </div>

            </div>
          )}

        </div>

      </div>

      {/* Sticky footer info */}
      <footer className="mt-auto border-t border-[#DEE2E6] bg-[#F1F3F5] py-4 text-center px-4">
        <p className="text-[11px] text-[#6C757D] font-bold font-mono">
          GDELT Realtime Tracker • Gemini AI Translation Engine • 100% совместимо с GitHub Pages
        </p>
      </footer>

    </div>
  );
}
