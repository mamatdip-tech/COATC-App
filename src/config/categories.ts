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
