export const INITIAL_CATEGORIES = [
  'Odia Kirtan',
  'Bhajan',
  'Harinam Sankirtan',
  'Jagannath Bhajan',
  'Devotional Music',
  'Temple Kirtan',
  'Bhajan Sandhya',
  'Festival Kirtan',
  'Danda',
  'Krushnaguru',
  'Odia Folk Music',
  'Sambalpuri Music',
  'Odissi Dance',
  'Traditional Dance',
  'Folk Dance',
  'Drama and Theatre',
  'Cultural Performance',
  'Singer',
  'Musician',
  'Instrumentalist',
  'YouTube Creator',
  'Digital Creator',
  'Cultural Team',
  'Event Entertainment',
  'Other',
];

export interface VideoDiscoveryCategory {
  id: string;
  label: string;
  aliases: string[];
}

export const VIDEO_DISCOVERY_CATEGORIES: VideoDiscoveryCategory[] = [
  { id: 'all', label: 'All Videos', aliases: [] },
  {
    id: 'odia_kirtan',
    label: 'Odia Kirtan',
    aliases: ['Odia Kirtan', 'Temple Kirtan', 'Festival Kirtan', 'Kirtan'],
  },
  { id: 'bhajan', label: 'Bhajan', aliases: ['Bhajan', 'Bhajan Sandhya'] },
  {
    id: 'harinam_sankirtan',
    label: 'Harinam Sankirtan',
    aliases: ['Harinam Sankirtan', 'Sankirtan'],
  },
  { id: 'jagannath_bhajan', label: 'Jagannath Bhajan', aliases: ['Jagannath Bhajan'] },
  { id: 'danda', label: 'Danda', aliases: ['Danda', 'Danda Nrutya', 'Danda Nacha'] },
  { id: 'krushnaguru', label: 'Krushnaguru', aliases: ['Krushnaguru', 'Krushna Guru'] },
  {
    id: 'odia_music',
    label: 'Odia Music',
    aliases: ['Odia Music', 'Odia Folk Music', 'Devotional Music', 'Singer', 'Musician', 'Instrumentalist'],
  },
  { id: 'sambalpuri_music', label: 'Sambalpuri Music', aliases: ['Sambalpuri Music'] },
  {
    id: 'dance',
    label: 'Dance',
    aliases: ['Dance', 'Odissi Dance', 'Traditional Dance', 'Folk Dance'],
  },
  { id: 'drama', label: 'Drama', aliases: ['Drama', 'Drama and Theatre', 'Theatre'] },
  {
    id: 'cultural_performance',
    label: 'Cultural Performance',
    aliases: ['Cultural Performance', 'Cultural Team', 'Event Entertainment', 'Paalaa'],
  },
  {
    id: 'creator_videos',
    label: 'Creator Videos',
    aliases: ['Creator Videos', 'YouTube Creator', 'Digital Creator', 'Creator'],
  },
];

export function videoMatchesDiscoveryCategory(videoCategory: string, filterId: string): boolean {
  if (!filterId || filterId === 'all') return true;
  const cat = VIDEO_DISCOVERY_CATEGORIES.find((c) => c.id === filterId);
  if (!cat) return videoCategory.toLowerCase() === filterId.toLowerCase();
  const normalized = (videoCategory || '').trim().toLowerCase();
  return cat.aliases.some((alias) => alias.toLowerCase() === normalized);
}

export type TeamType =
  | 'kirtan'
  | 'danda'
  | 'krushnaguru'
  | 'cultural'
  | 'music'
  | 'dance'
  | 'other';

export interface TeamTypeConfig {
  id: TeamType;
  label: string;
  description: string;
  badgeColor: string;
}

export const TEAM_TYPES_CONFIG: TeamTypeConfig[] = [
  {
    id: 'kirtan',
    label: 'Kirtan Team',
    description: 'Traditional Harinam, Sankirtan & devotional mandalis',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  {
    id: 'danda',
    label: 'Danda',
    description: 'Traditional Ganjam & Odisha Danda Nacha ritual troupes',
    badgeColor: 'bg-rose-100 text-rose-900 border-rose-300',
  },
  {
    id: 'krushnaguru',
    label: 'Krushnaguru',
    description: 'Divine Krushnaguru Mahima, Geeta byakhya & bhajan groups',
    badgeColor: 'bg-purple-100 text-purple-900 border-purple-300',
  },
  {
    id: 'cultural',
    label: 'Cultural Team',
    description: 'Traditional Paalaa, Daskathia, drama & folk ensembles',
    badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  },
  {
    id: 'music',
    label: 'Music Team',
    description: 'Devotional orchestra, stage melody & instrumental bands',
    badgeColor: 'bg-blue-100 text-blue-900 border-blue-300',
  },
  {
    id: 'dance',
    label: 'Dance Team',
    description: 'Odissi, Sambalpuri, Ranapa, Chhau & folk dance troupes',
    badgeColor: 'bg-indigo-100 text-indigo-900 border-indigo-300',
  },
  {
    id: 'other',
    label: 'Other',
    description: 'Specialized folk artists and cultural performers',
    badgeColor: 'bg-stone-100 text-stone-900 border-stone-300',
  },
];

export function getTeamTypeLabel(type: TeamType | string): string {
  const match = TEAM_TYPES_CONFIG.find((t) => t.id === type);
  return match ? match.label : 'Cultural Team';
}

export default INITIAL_CATEGORIES;
