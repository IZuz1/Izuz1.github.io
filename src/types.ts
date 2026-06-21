export interface GDeltArticle {
  title: string;
  url: string;
  seendate: string; // e.g., "20260621T142100Z"
  domain: string;
  language: string;
  sourcecountry: string;
  socialimage?: string;
  
  // Client-added interactive state
  translatedTitle?: string;
  translationStatus?: 'untranslated' | 'translating' | 'translated' | 'failed';
}

export interface SearchConfig {
  query: string;
  maxRecords: number;
  sort: 'DateDesc' | 'Date';
  themeFilter: string;
}

export interface UserConfig {
  githubPagesMode: boolean; // activates public CORS proxy and/or client-side API usage
  corsProxyUrl: string; // e.g., "https://api.allorigins.win/raw?url="
  clientGeminiApiKey: string; // optional direct client translation for GitHub Pages
  autoTranslate: boolean;
}

export interface TopicPreset {
  id: string;
  label: string;
  description: string;
  query: string;
  category: 'general' | 'tech_science' | 'economy_politics' | 'crisis';
  iconName: string;
}
