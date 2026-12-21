import React, { useState } from 'react';
import {
  Compass,
  Search,
  MapPin,
  Sparkles,
  Users,
  Video,
  Calendar,
  Filter,
  ArrowRight,
  Heart,
  ChevronRight,
  Music,
  Flame,
  Award,
  Clock,
  Layers,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { TeamCard } from '../cards/TeamCard';
import { ArtistCard } from '../cards/ArtistCard';
import { VideoCard } from '../cards/VideoCard';
import { EventCard } from '../cards/EventCard';
import { CreatorCard } from '../cards/CreatorCard';
import { Button, Badge } from '../common/UIComponents';
import { ODISHA_DISTRICTS } from '../../config/districts';
import {
  TeamProfile,
  ArtistProfile,
  VideoContent,
  COATCEvent,
  CreatorProfile,
} from '../../types';
import { Language, translations } from '../../utils/localization';
import BRAND_CONFIG from '../../config/brand';

interface ExploreViewProps {
  onSelectTeam: (team: TeamProfile) => void;
  onBookTeam: (team: TeamProfile) => void;
  onSelectArtist?: (artist: ArtistProfile) => void;
  onBookArtist?: (artist: ArtistProfile) => void;
  onPlayVideo: (video: VideoContent) => void;
  onSelectEvent: (event: COATCEvent) => void;
  onSelectCreator: (creator: CreatorProfile) => void;
  onSupportCreator: (creator: CreatorProfile) => void;
  onNavigateTab: (tab: string) => void;
  onOpenAuth?: (mode?: 'signin' | 'signup') => void;
  lang: Language;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  onSelectTeam,
  onBookTeam,
  onSelectArtist,
  onBookArtist,
  onPlayVideo,
  onSelectEvent,
  onSelectCreator,
  onSupportCreator,
  onNavigateTab,
  onOpenAuth,
  lang,
}) => {
  const { teams, artists, videos, events, creators } = useApp();
  const { userProfile } = useAuth();
  const t = translations[lang];

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('All Odisha');
  const [activeCommunity, setActiveCommunity] = useState<'kirtan' | 'danda' | 'krushnaguru'>('kirtan');

  // Filter logic for search across teams
  const filteredTeams = teams.filter((team) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      team.name.toLowerCase().includes(q) ||
      team.description.toLowerCase().includes(q) ||
      team.leadSinger?.toLowerCase().includes(q) ||
      team.districtName?.toLowerCase().includes(q) ||
      team.town?.toLowerCase().includes(q) ||
      team.categories.some((c) => c.toLowerCase().includes(q));

    const matchesDistrict =
      selectedDistrict === 'All Odisha' ||
      team.districtName?.toLowerCase() === selectedDistrict.toLowerCase() ||
      team.district?.toLowerCase() === selectedDistrict.toLowerCase() ||
      team.location?.toLowerCase().includes(selectedDistrict.toLowerCase());

    return matchesSearch && matchesDistrict;
  });

  // Filter logic for artists
  const filteredArtists = artists.filter((artist) => {
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      artist.name.toLowerCase().includes(q) ||
      artist.bio.toLowerCase().includes(q) ||
      artist.districtName?.toLowerCase().includes(q) ||
      artist.town?.toLowerCase().includes(q) ||
      artist.categories.some((c) => c.toLowerCase().includes(q)) ||
      artist.skills.some((s) => s.toLowerCase().includes(q));

    const matchesDistrict =
      selectedDistrict === 'All Odisha' ||
      artist.districtName?.toLowerCase() === selectedDistrict.toLowerCase();

    return matchesSearch && matchesDistrict;
  });

  // Recently Added items (teams and artists sorted by recency)
  const recentlyAddedTeams = [...teams].sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1)).slice(0, 4);

  // Community-specific records
  const kirtanCommunityTeams = teams.filter(
    (t) => t.teamType === 'kirtan' || t.categories.some((c) => c.toLowerCase().includes('kirtan'))
  );
  const dandaCommunityTeams = teams.filter(
    (t) => t.teamType === 'danda' || t.categories.some((c) => c.toLowerCase().includes('danda'))
  );
  const krushnaguruCommunityTeams = teams.filter(
    (t) => t.teamType === 'krushnaguru' || t.categories.some((c) => c.toLowerCase().includes('krushnaguru'))
  );

  return (
    <div className="space-y-10 pb-16">
      {/* 1. HERO SECTION (Strictly matching Section 9 spec) */}
      <section className="relative rounded-3xl overflow-hidden bg-stone-900 border border-stone-800 text-white shadow-xl">
        <div className="absolute inset-0 bg-gradient-to-r from-stone-950 via-stone-900/90 to-amber-950/60 z-10" />
        <img
          src="https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=1600&q=80"
          alt="Odisha Cultural Heritage"
          className="absolute inset-0 w-full h-full object-cover opacity-35 scale-105"
        />

        <div className="relative z-20 px-6 py-10 sm:px-10 sm:py-14 max-w-4xl space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-bold tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{BRAND_CONFIG.tagline}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight font-display">
            Discover Odisha's Talent
          </h1>

          <p className="text-stone-300 text-xs sm:text-base max-w-2xl leading-relaxed">
            Find artists, connect with creative teams, discover events and celebrate the culture of Odisha.
          </p>

          {/* Search & District Selector Controls */}
          <div className="pt-2">
            <div className="bg-white/95 backdrop-blur-md p-2 rounded-2xl shadow-xl flex flex-col md:flex-row gap-2 border border-white/20 text-stone-900">
              {/* Search text input */}
              <div className="flex-1 flex items-center px-3 gap-2">
                <Search className="w-4 h-4 text-stone-400 shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search artists, teams, creators or events..."
                  className="w-full text-xs sm:text-sm py-2 bg-transparent outline-none text-stone-900 placeholder:text-stone-400"
                />
              </div>

              {/* District Dropdown - All 30 Districts */}
              <div className="flex items-center px-3 gap-2 border-t md:border-t-0 md:border-l border-stone-200">
                <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                <select
                  value={selectedDistrict}
                  onChange={(e) => setSelectedDistrict(e.target.value)}
                  className="w-full md:w-56 text-xs sm:text-sm py-2 bg-transparent outline-none text-stone-800 font-medium"
                >
                  <option value="All Odisha">Choose your district</option>
                  {ODISHA_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name} District
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={() => onNavigateTab('teams')}
                className="bg-amber-600 hover:bg-amber-700 text-white font-bold px-5 py-2.5 rounded-xl text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 shrink-0 shadow-md"
              >
                <span>Find Talent</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Hero Action Buttons (Primary & Secondary as per Section 9) */}
          <div className="pt-3 flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="md"
              onClick={() => onNavigateTab('teams')}
              className="bg-amber-600 hover:bg-amber-700 font-bold px-5 text-xs sm:text-sm"
            >
              Explore Artists & Teams
            </Button>

            <Button
              variant="secondary"
              size="md"
              onClick={() => onNavigateTab('events')}
              className="bg-white/20 hover:bg-white/30 text-white font-bold border border-white/20 text-xs sm:text-sm"
            >
              Find an Event
            </Button>

            {!userProfile && onOpenAuth && (
              <Button
                variant="outline"
                size="md"
                onClick={() => onOpenAuth('signup')}
                className="text-amber-200 border-amber-400/50 hover:bg-white/10 font-bold text-xs sm:text-sm"
              >
                Join COATC
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* 2. SECTION: Popular Teams */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Users className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                Popular Teams
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Top performing Kirtan mandalis, Danda groups, Krushnaguru ensembles & melody bands
            </p>
          </div>

          <button
            onClick={() => onNavigateTab('teams')}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>View All ({teams.length})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTeams.slice(0, 4).map((team) => (
            <TeamCard
              key={team.id}
              team={team}
              onSelect={onSelectTeam}
              onBook={onBookTeam}
            />
          ))}
        </div>
      </section>

      {/* 3. SECTION: Featured Artists */}
      {artists && artists.length > 0 && onSelectArtist && onBookArtist && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Music className="w-5 h-5 text-amber-600" />
                <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                  Featured Artists
                </h2>
              </div>
              <p className="text-xs text-stone-500 mt-0.5">
                Classical Odia vocalists, Mridanga maestros, Odissi dancers & solo performers
              </p>
            </div>

            <button
              onClick={() => onNavigateTab('teams')}
              className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
            >
              <span>Explore Artists</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredArtists.slice(0, 4).map((artist) => (
              <ArtistCard
                key={artist.id}
                artist={artist}
                onSelect={onSelectArtist}
                onBook={onBookArtist}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. SECTION: Trending Videos */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Video className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                Trending Videos
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Sacred ritual recordings, stage recitals, and Odia devotional clips
            </p>
          </div>

          <button
            onClick={() => onNavigateTab('videos')}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>All Videos ({videos.length})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {videos.slice(0, 4).map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              onPlay={onPlayVideo}
            />
          ))}
        </div>
      </section>

      {/* 5. SECTION: Upcoming Events */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                Upcoming Events
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Live Sankirtan gatherings, Danda Jatra melas, and Bhajan Sandhya recitals across Odisha
            </p>
          </div>

          <button
            onClick={() => onNavigateTab('events')}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>All Events ({events.length})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {events.slice(0, 3).map((event) => (
            <EventCard key={event.id} event={event} onSelect={onSelectEvent} />
          ))}
        </div>
      </section>

      {/* 6. SECTION: Discover by District (All 30 Odisha Districts) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                Discover by District
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Explore local performing talent across all 30 official districts of Odisha
            </p>
          </div>

          {selectedDistrict !== 'All Odisha' && (
            <button
              onClick={() => setSelectedDistrict('All Odisha')}
              className="text-xs font-bold text-amber-700 hover:underline"
            >
              Reset to All ({ODISHA_DISTRICTS.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
          {ODISHA_DISTRICTS.map((district) => {
            const isSelected = selectedDistrict.toLowerCase() === district.name.toLowerCase();
            const districtTeamCount = teams.filter(
              (t) =>
                t.districtName?.toLowerCase() === district.name.toLowerCase() ||
                t.districtId?.toLowerCase() === district.id.toLowerCase()
            ).length;

            return (
              <button
                key={district.id}
                onClick={() => {
                  setSelectedDistrict(isSelected ? 'All Odisha' : district.name);
                }}
                className={`p-2.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'border-amber-600 bg-amber-50 shadow-xs'
                    : 'border-stone-200 bg-white hover:border-amber-300 hover:bg-stone-50'
                }`}
              >
                <div className="font-bold text-xs text-stone-900 truncate">{district.name}</div>
                <div className="text-[10px] text-stone-500 mt-1 flex items-center justify-between">
                  <span>{district.towns[0]}</span>
                  {districtTeamCount > 0 && (
                    <span className="font-semibold text-amber-700 bg-amber-100/80 px-1 rounded text-[9px]">
                      {districtTeamCount}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 7. SECTION: Popular Creators */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                Popular Creators
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Odisha content creators archiving folk rituals, singing Jananas & sharing cultural heritage
            </p>
          </div>

          <button
            onClick={() => onNavigateTab('creators')}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>All Creators ({creators.length})</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {creators.slice(0, 3).map((creator) => (
            <CreatorCard
              key={creator.id}
              creator={creator}
              onSelect={onSelectCreator}
              onSupport={onSupportCreator}
            />
          ))}
        </div>
      </section>

      {/* 8. SECTION: Recently Added */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                Recently Added
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Freshly registered troupes and cultural artists onboarded onto COATC
            </p>
          </div>

          <button
            onClick={() => onNavigateTab('teams')}
            className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1"
          >
            <span>Explore All</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {recentlyAddedTeams.map((team) => (
            <div key={`recent-${team.id}`} className="relative">
              <div className="absolute top-2 right-2 z-10 bg-amber-600 text-white text-[10px] font-extrabold px-2 py-0.5 rounded-full shadow-sm">
                New
              </div>
              <TeamCard
                team={team}
                onSelect={onSelectTeam}
                onBook={onBookTeam}
              />
            </div>
          ))}
        </div>
      </section>

      {/* 9. SECTION: Cultural Communities (Kirtan & Devotional Music, Danda, Krushnaguru) */}
      <section className="space-y-4 bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-600" />
              <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 tracking-tight">
                Cultural Communities
              </h2>
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              Dedicated tradition hubs celebrating Odisha's distinct spiritual and ritual heritage
            </p>
          </div>

          {/* Tradition selector pills */}
          <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
            <button
              onClick={() => setActiveCommunity('kirtan')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeCommunity === 'kirtan'
                  ? 'bg-white text-amber-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Kirtan & Devotional Music
            </button>
            <button
              onClick={() => setActiveCommunity('danda')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeCommunity === 'danda'
                  ? 'bg-white text-rose-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Danda
            </button>
            <button
              onClick={() => setActiveCommunity('krushnaguru')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeCommunity === 'krushnaguru'
                  ? 'bg-white text-purple-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Krushnaguru
            </button>
          </div>
        </div>

        {/* Community View Content */}
        <div className="pt-2">
          {activeCommunity === 'kirtan' && (
            <div className="space-y-3">
              <div className="p-3 bg-amber-50/70 border border-amber-200/60 rounded-xl text-xs text-amber-900 flex items-center justify-between">
                <span>
                  <strong>Harinam Sankirtan Mandalis:</strong> Authentic Naam Samkirtana, Astapadi, and temple bhajan troupes with Mridanga and Kartal.
                </span>
                <span className="font-bold text-amber-800 shrink-0 ml-2">
                  {kirtanCommunityTeams.length} Troupes
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {kirtanCommunityTeams.slice(0, 3).map((team) => (
                  <TeamCard key={`comm-${team.id}`} team={team} onSelect={onSelectTeam} onBook={onBookTeam} />
                ))}
              </div>
            </div>
          )}

          {activeCommunity === 'danda' && (
            <div className="space-y-3">
              <div className="p-3 bg-rose-50/70 border border-rose-200/60 rounded-xl text-xs text-rose-900 flex items-center justify-between">
                <span>
                  <strong>Danda Nacha Groups:</strong> Ancient Shiva-Gauri penance traditions, Dhuli Danda, and Agni Danda sacred performances.
                </span>
                <span className="font-bold text-rose-800 shrink-0 ml-2">
                  {dandaCommunityTeams.length} Troupes
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {dandaCommunityTeams.map((team) => (
                  <TeamCard key={`comm-${team.id}`} team={team} onSelect={onSelectTeam} onBook={onBookTeam} />
                ))}
              </div>
            </div>
          )}

          {activeCommunity === 'krushnaguru' && (
            <div className="space-y-3">
              <div className="p-3 bg-purple-50/70 border border-purple-200/60 rounded-xl text-xs text-purple-900 flex items-center justify-between">
                <span>
                  <strong>Krushnaguru Ensembles:</strong> Srimad Bhagavad Gita discourses, Guru Vandana, and devotional chanting groups.
                </span>
                <span className="font-bold text-purple-800 shrink-0 ml-2">
                  {krushnaguruCommunityTeams.length} Troupes
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {krushnaguruCommunityTeams.map((team) => (
                  <TeamCard key={`comm-${team.id}`} team={team} onSelect={onSelectTeam} onBook={onBookTeam} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Demo MVP Mode Notice */}
      <div className="text-center text-[11px] text-stone-400 max-w-xl mx-auto py-2">
        COATC MVP Platform. Seeded demonstration profiles from Khordha, Puri, Cuttack, Sambalpur, Ganjam, and Nayagarh. Every demo record contains <code className="text-amber-700 bg-amber-50 px-1 py-0.5 rounded">isDemo: true</code>.
      </div>
    </div>
  );
};

export default ExploreView;
