import { TopicPreset } from '../types';

export const TOPIC_PRESETS: TopicPreset[] = [
  {
    id: 'headlines',
    label: 'Главные мировые новости',
    description: 'Последние актуальные события по всему миру',
    query: '(world OR global OR news) AND language:english',
    category: 'general',
    iconName: 'Globe',
  },
  {
    id: 'ai_tech',
    label: 'ИИ и современные технологии',
    description: 'Искусственный интеллект, нейросети, стартапы и девайсы',
    query: '("artificial intelligence" OR "generative AI" OR "machine learning" OR ChatGPT OR tech OR silicon vallley) AND language:english',
    category: 'tech_science',
    iconName: 'Cpu',
  },
  {
    id: 'economy',
    label: 'Экономика и рынки',
    description: 'Инфляция, акции, финансы, криптовалюты и крупный бизнес',
    query: '(economy OR inflation OR stocks OR crypto OR bitcoin OR Nasdaq OR finance) AND language:english',
    category: 'economy_politics',
    iconName: 'TrendingUp',
  },
  {
    id: 'space_science',
    label: 'Космос и наука',
    description: 'Космические полеты, научные открытия, физика и космическая съемка',
    query: '(space OR astronomy OR NASA OR scientific OR physics OR Mars OR telescope) AND language:english',
    category: 'tech_science',
    iconName: 'Rocket',
  },
  {
    id: 'politics',
    label: 'Геополитика и выборы',
    description: 'Выборы, дипломатические встречи, лидеры государств и реформы',
    query: '(politics OR election OR government OR president OR congress OR diplomacy OR summit) AND language:english',
    category: 'economy_politics',
    iconName: 'Landmark',
  },
  {
    id: 'climate_env',
    label: 'Климат и पर्यावरण',
    description: 'Климатические изменения, зеленая энергетика и экологические инициативы',
    query: '("climate change" OR ecological OR global warming OR solar OR wind power OR environmental) AND language:english',
    category: 'general',
    iconName: 'Leaf',
  },
  {
    id: 'crisis_disasters',
    label: 'Катаклизмы и ЧС',
    description: 'Ураганы, наводнения, землетрясения, пожары и техногенные аварии',
    query: '(earthquake OR flood OR hurricane OR storm OR wildfire OR disaster OR emergency) AND language:english',
    category: 'crisis',
    iconName: 'Flame',
  },
  {
    id: 'health_biotech',
    label: 'Медицина и Здоровье',
    description: 'Прорывы в медицине, биотехнологии, вирусология и здоровье населения',
    query: '(medicine OR health OR FDA OR breakthrough OR clinical trial OR pandemic OR virus) AND language:english',
    category: 'tech_science',
    iconName: 'HeartPulse',
  }
];

export const OFFLINE_BACKUP_NEWS = [
  {
    title: "SpaceX achieves historic triple landing of heavy booster vehicles during flight test",
    url: "https://example.com/spacex-landing",
    seendate: "20260621T182000Z",
    domain: "spaceflightnow.com",
    language: "English",
    sourcecountry: "United States",
    socialimage: "https://images.unsplash.com/photo-1541185933-ef5d8ed016c2?w=800&auto=format&fit=crop&q=60"
  },
  {
    title: "Global Summit outlines aggressive 10-year goal for carbon neutral industrial hubs",
    url: "https://example.com/climatechange-summit",
    seendate: "20260621T171500Z",
    domain: "reuters.com",
    language: "English",
    sourcecountry: "United Kingdom",
    socialimage: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=800&auto=format&fit=crop&q=60"
  },
  {
    title: "AI models achieve superhuman accuracy in early brain aneurysm diagnosis during key trials",
    url: "https://example.com/ai-medtech-news",
    seendate: "20260621T161000Z",
    domain: "nature.com",
    language: "English",
    sourcecountry: "United Kingdom",
    socialimage: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&auto=format&fit=crop&q=60"
  },
  {
    title: "Central banks coordinate coordinated rate cuts as inflation indicators stabilize globally",
    url: "https://example.com/economy-central-banks",
    seendate: "20260621T154500Z",
    domain: "bloomberg.com",
    language: "English",
    sourcecountry: "United States",
    socialimage: "https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=800&auto=format&fit=crop&q=60"
  },
  {
    title: "New solid-state battery manufacturing technique doubles EV ranges while slashing charging latency",
    url: "https://example.com/ev-solidstate-battery",
    seendate: "20260621T142000Z",
    domain: "techcrunch.com",
    language: "English",
    sourcecountry: "United States",
    socialimage: "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=800&auto=format&fit=crop&q=60"
  }
];
