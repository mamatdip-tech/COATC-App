import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { TeamCard } from '../cards/TeamCard';
import { ArtistCard } from '../cards/ArtistCard';
import { VideoCard } from '../cards/VideoCard';
import { EventCard } from '../cards/EventCard';
import { CreatorCard } from '../cards/CreatorCard';
import {
  TeamProfile,
  ArtistProfile,
  TeamType,
  VideoContent,
  COATCEvent,
  CreatorProfile,
} from '../../types';
import {
  Search,
  MapPin,
  Filter,
  Plus,
  ShieldCheck,
  Sparkles,
  Users,
  Music,
  Flame,
  Star,
  DollarSign,
  CheckCircle2,
  Calendar,
  Video,
  X,
  RotateCcw,
} from 'lucide-react';
import { Button, Badge } from '../common/UIComponents';
import { ODISHA_DISTRICTS, getTownsForDistrict } from '../../config/districts';
import { INITIAL_CATEGORIES, TEAM_TYPES_CONFIG } from '../../config/categories';
import { Modal } from '../common/Modal';
import { isRecordEffectivelyVerified } from '../../services/adminService';

interface TeamsViewProps {
  onSelectTeam: (team: TeamProfile) => void;
  onBookTeam: (team: TeamProfile) => void;
  onSelectArtist?: (artist: ArtistProfile) => void;
  onBookArtist?: (artist: ArtistProfile) => void;
  onPlayVideo?: (video: VideoContent) => void;
  onSelectEvent?: (event: COATCEvent) => void;
  onSelectCreator?: (creator: CreatorProfile) => void;
  onSupportCreator?: (creator: CreatorProfile) => void;
}

type DiscoveryTab = 'all' | 'artists' | 'teams' | 'creators' | 'videos' | 'events';

export const TeamsView: React.FC<TeamsViewProps> = ({
  onSelectTeam,
  onBookTeam,
  onSelectArtist,
  onBookArtist,
  onPlayVideo,
  onSelectEvent,
  onSelectCreator,
  onSupportCreator,
}) => {
  const { teams, artists, videos, events, creators, createTeam } = useApp();
  const { userProfile } = useAuth();

  // Active Discovery Tab
  const [activeTab, setActiveTab] = useState<DiscoveryTab>('all');

  // Search & Filters State
  const [search, setSearch] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('All Odisha');
  const [selectedTown, setSelectedTown] = useState('All Towns');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedTeamType, setSelectedTeamType] = useState<string>('all');
  const [selectedRating, setSelectedRating] = useState<number>(0); // 0 = any, 4 = 4.0+, 4.5 = 4.5+
  const [selectedPriceRange, setSelectedPriceRange] = useState<string>('all'); // all, under_10k, 10k_25k, 25k_plus
  const [filterAvailableOnly, setFilterAvailableOnly] = useState(false);
  const [filterVerifiedOnly, setFilterVerifiedOnly] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Register Modal State
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamType, setNewTeamType] = useState<TeamType>('kirtan');
  const [newTagline, setNewTagline] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDistrictId, setNewDistrictId] = useState('puri');
  const [newTown, setNewTown] = useState('Puri');
  const [newLead, setNewLead] = useState('');
  const [newLeadRole, setNewLeadRole] = useState('Lead Singer & Director');
  const [newPrice, setNewPrice] = useState(12000);
  const [newMembersCount, setNewMembersCount] = useState(8);
  const [newCategory, setNewCategory] = useState('Odia Kirtan');
  const [newCoverURL, setNewCoverURL] = useState('');

  const townsForFilter =
    selectedDistrict !== 'All Odisha' ? getTownsForDistrict(selectedDistrict) : [];

  const handleDistrictFilterChange = (dist: string) => {
    setSelectedDistrict(dist);
    setSelectedTown('All Towns');
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedDistrict('All Odisha');
    setSelectedTown('All Towns');
    setSelectedCategory('All Categories');
    setSelectedTeamType('all');
    setSelectedRating(0);
    setSelectedPriceRange('all');
    setFilterAvailableOnly(false);
    setFilterVerifiedOnly(false);
  };

  // 1. FILTER TEAMS
  const filteredTeams = teams.filter((t) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.leadSinger?.toLowerCase().includes(q) ||
      t.districtName?.toLowerCase().includes(q) ||
      t.town?.toLowerCase().includes(q) ||
      t.categories.some((c) => c.toLowerCase().includes(q));

    const matchesDistrict =
      selectedDistrict === 'All Odisha' ||
      t.districtName?.toLowerCase() === selectedDistrict.toLowerCase() ||
      t.district?.toLowerCase() === selectedDistrict.toLowerCase();

    const matchesTown =
      selectedTown === 'All Towns' ||
      t.town?.toLowerCase() === selectedTown.toLowerCase();

    const matchesCategory =
      selectedCategory === 'All Categories' ||
      t.categories.some((c) => c.toLowerCase() === selectedCategory.toLowerCase());

    const matchesType =
      selectedTeamType === 'all' ||
      t.teamType === selectedTeamType ||
      (selectedTeamType === 'kirtan' && (!t.teamType || t.teamType === 'kirtan'));

    const matchesRating = selectedRating === 0 || (t.rating || 0) >= selectedRating;

    let matchesPrice = true;
    if (selectedPriceRange === 'under_10k') matchesPrice = (t.startingPrice || 0) <= 10000;
    else if (selectedPriceRange === '10k_25k')
      matchesPrice = (t.startingPrice || 0) > 10000 && (t.startingPrice || 0) <= 25000;
    else if (selectedPriceRange === '25k_plus') matchesPrice = (t.startingPrice || 0) > 25000;

    const matchesAvailability = !filterAvailableOnly || t.isAvailableForBooking === true;
    const matchesVerified = !filterVerifiedOnly || isRecordEffectivelyVerified(t);

    return (
      matchesSearch &&
      matchesDistrict &&
      matchesTown &&
      matchesCategory &&
      matchesType &&
      matchesRating &&
      matchesPrice &&
      matchesAvailability &&
      matchesVerified
    );
  });

  // 2. FILTER ARTISTS
  const filteredArtists = artists.filter((a) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.bio.toLowerCase().includes(q) ||
      a.districtName?.toLowerCase().includes(q) ||
      a.town?.toLowerCase().includes(q) ||
      a.categories.some((c) => c.toLowerCase().includes(q)) ||
      a.skills.some((s) => s.toLowerCase().includes(q));

    const matchesDistrict =
      selectedDistrict === 'All Odisha' ||
      a.districtName?.toLowerCase() === selectedDistrict.toLowerCase();

    const matchesTown =
      selectedTown === 'All Towns' ||
      a.town?.toLowerCase() === selectedTown.toLowerCase();

    const matchesCategory =
      selectedCategory === 'All Categories' ||
      a.categories.some((c) => c.toLowerCase() === selectedCategory.toLowerCase());

    let matchesPrice = true;
    if (selectedPriceRange === 'under_10k') matchesPrice = (a.startingPrice || 0) <= 10000;
    else if (selectedPriceRange === '10k_25k')
      matchesPrice = (a.startingPrice || 0) > 10000 && (a.startingPrice || 0) <= 25000;
    else if (selectedPriceRange === '25k_plus') matchesPrice = (a.startingPrice || 0) > 25000;

    const matchesAvailability = !filterAvailableOnly || a.isAvailableForBooking === true;
    const matchesVerified = !filterVerifiedOnly || isRecordEffectivelyVerified(a);

    return (
      matchesSearch &&
      matchesDistrict &&
      matchesTown &&
      matchesCategory &&
      matchesPrice &&
      matchesAvailability &&
      matchesVerified
    );
  });

  // 3. FILTER CREATORS
  const filteredCreators = creators.filter((c) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.bio.toLowerCase().includes(q) ||
      c.districtName?.toLowerCase().includes(q) ||
      c.town?.toLowerCase().includes(q) ||
      c.youtubeChannelName?.toLowerCase().includes(q);

    const matchesDistrict =
      selectedDistrict === 'All Odisha' ||
      c.districtName?.toLowerCase() === selectedDistrict.toLowerCase();

    const matchesVerified = !filterVerifiedOnly || isRecordEffectivelyVerified(c);

    return matchesSearch && matchesDistrict && matchesVerified;
  });

  // 4. FILTER VIDEOS
  const filteredVideos = videos.filter((v) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      v.title.toLowerCase().includes(q) ||
      v.description?.toLowerCase().includes(q) ||
      v.creatorName?.toLowerCase().includes(q) ||
      v.category?.toLowerCase().includes(q);

    const matchesCategory =
      selectedCategory === 'All Categories' ||
      v.category?.toLowerCase() === selectedCategory.toLowerCase();

    return matchesSearch && matchesCategory;
  });

  // 5. FILTER EVENTS
  const filteredEvents = events.filter((e) => {
    const q = search.toLowerCase().trim();
    const matchesSearch =
      !q ||
      e.title.toLowerCase().includes(q) ||
      e.description.toLowerCase().includes(q) ||
      e.districtName?.toLowerCase().includes(q) ||
      e.town?.toLowerCase().includes(q) ||
      e.category?.toLowerCase().includes(q);

    const matchesDistrict =
      selectedDistrict === 'All Odisha' ||
      e.districtName?.toLowerCase() === selectedDistrict.toLowerCase();

    const matchesTown =
      selectedTown === 'All Towns' ||
      e.town?.toLowerCase() === selectedTown.toLowerCase();

    const matchesCategory =
      selectedCategory === 'All Categories' ||
      e.category?.toLowerCase() === selectedCategory.toLowerCase();

    return matchesSearch && matchesDistrict && matchesTown && matchesCategory;
  });

  // Registration submit
  const handleRegisterTeam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName) return;

    const districtObj = ODISHA_DISTRICTS.find((d) => d.id === newDistrictId);
    const districtName = districtObj ? districtObj.name : 'Puri';

    createTeam({
      ownerId: userProfile?.id || `usr-${Date.now()}`,
      name: newTeamName,
      teamType: newTeamType,
      tagline: newTagline || 'Authentic traditional performing ensemble of Odisha',
      description: newDesc || `${newTeamName} brings devotional harmony and traditional Odia heritage.`,
      districtId: newDistrictId,
      districtName,
      town: newTown,
      photoURL:
        newCoverURL ||
        'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=800&q=80',
      coverURL:
        newCoverURL ||
        'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1200&q=80',
      isVerified: false,
      categories: [newCategory],
      startingPrice: Number(newPrice) || 10000,
      membersCount: Number(newMembersCount) || 6,
      leadSinger: newLead || 'Main Performer',
      leadRole: newLeadRole,
      gallery: [],
      isAvailableForBooking: true,
      isDemo: !userProfile,
    });

    setIsRegisterModalOpen(false);
    setNewTeamName('');
    setNewTagline('');
    setNewDesc('');
    setNewLead('');
  };

  const hasActiveFilters =
    selectedDistrict !== 'All Odisha' ||
    selectedTown !== 'All Towns' ||
    selectedCategory !== 'All Categories' ||
    selectedTeamType !== 'all' ||
    selectedRating > 0 ||
    selectedPriceRange !== 'all' ||
    filterAvailableOnly ||
    filterVerifiedOnly ||
    search.length > 0;

  return (
    <div className="space-y-6 pb-16">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-700 via-orange-600 to-amber-800 rounded-3xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden">
        <div className="absolute right-0 bottom-0 opacity-15 pointer-events-none transform translate-x-10 translate-y-10">
          <img src="/icon.svg" alt="Odisha Mandala" className="w-80 h-80" />
        </div>

        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold text-amber-100">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Odisha Talent Discovery Directory</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
            Explore Artists, Teams, Creators & Cultural Events
          </h1>

          <p className="text-amber-100 text-xs sm:text-sm leading-relaxed max-w-2xl">
            Browse verified Sankirtan mandalis, Danda Nacha troupes, Krushnaguru groups, Paalaa artists,
            vocalists, and cultural creators across all 30 districts of Odisha.
          </p>

          <div className="pt-2 flex flex-wrap gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsRegisterModalOpen(true)}
              className="bg-white text-amber-900 hover:bg-amber-50 font-bold shadow-md flex items-center gap-1.5 text-xs py-2 px-4"
            >
              <Plus className="w-4 h-4 text-amber-600" />
              <span>Register Team, Danda, Krushnaguru or Troupe</span>
            </Button>
          </div>
        </div>
      </div>

      {/* DISCOVERY TABS (All Artists Teams Creators Videos Events) as per Section 10 */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none border-b border-stone-200">
        {[
          { id: 'all', label: 'All', count: filteredTeams.length + filteredArtists.length + filteredCreators.length },
          { id: 'artists', label: 'Artists', count: filteredArtists.length },
          { id: 'teams', label: 'Teams', count: filteredTeams.length },
          { id: 'creators', label: 'Creators', count: filteredCreators.length },
          { id: 'videos', label: 'Videos', count: filteredVideos.length },
          { id: 'events', label: 'Events', count: filteredEvents.length },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as DiscoveryTab)}
            className={`px-4 py-2 text-xs sm:text-sm font-bold border-b-2 transition-all shrink-0 flex items-center gap-1.5 ${
              activeTab === tab.id
                ? 'border-amber-600 text-amber-900'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <span>{tab.label}</span>
            <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-stone-100 text-stone-600 font-semibold">
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* SEARCH AND PRIMARY FILTER BAR */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search Input across Artist names, Team names, Creator names, Video titles, Event names, Districts, Categories */}
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search artist, team, creator, video, district, category..."
              className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          {/* District Filter: All 30 Districts */}
          <div className="md:col-span-3 relative">
            <MapPin className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
            <select
              value={selectedDistrict}
              onChange={(e) => handleDistrictFilterChange(e.target.value)}
              className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm outline-none focus:ring-2 focus:ring-amber-500/20"
            >
              <option value="All Odisha">All Odisha (30 Districts)</option>
              {ODISHA_DISTRICTS.map((d) => (
                <option key={d.id} value={d.name}>
                  {d.name} District
                </option>
              ))}
            </select>
          </div>

          {/* Town Filter (dynamic based on selected district) */}
          <div className="md:col-span-2 relative">
            <select
              value={selectedTown}
              onChange={(e) => setSelectedTown(e.target.value)}
              disabled={selectedDistrict === 'All Odisha'}
              className="w-full px-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm outline-none focus:ring-2 focus:ring-amber-500/20 disabled:opacity-50"
            >
              <option value="All Towns">All Towns</option>
              {townsForFilter.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Advanced Filter Toggle & Reset */}
          <div className="md:col-span-2 flex items-center gap-1.5">
            <button
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              className={`flex-1 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                showAdvancedFilters
                  ? 'border-amber-600 bg-amber-50 text-amber-900'
                  : 'border-stone-200 hover:bg-stone-50 text-stone-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>Filters</span>
            </button>

            {hasActiveFilters && (
              <button
                onClick={handleResetFilters}
                className="p-2.5 rounded-xl border border-stone-200 text-stone-500 hover:text-stone-800 hover:bg-stone-50"
                title="Reset all filters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* TEAM TYPES FILTER PILLS (Section 10 spec) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-1 pb-1 scrollbar-none text-xs">
          <span className="text-stone-400 font-semibold shrink-0 text-[11px] mr-1">Team Type:</span>
          <button
            onClick={() => setSelectedTeamType('all')}
            className={`px-3 py-1 rounded-full font-bold transition-colors shrink-0 ${
              selectedTeamType === 'all'
                ? 'bg-stone-900 text-white'
                : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
            }`}
          >
            All
          </button>
          {TEAM_TYPES_CONFIG.map((t) => (
            <button
              key={t.id}
              onClick={() => setSelectedTeamType(t.id)}
              className={`px-3 py-1 rounded-full font-bold transition-colors shrink-0 ${
                selectedTeamType === t.id
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* ADVANCED FILTER PANEL (Rating, Price, Availability, Verified, Category) */}
        {showAdvancedFilters && (
          <div className="pt-3 border-t border-stone-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Category Filter */}
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Category</label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
              >
                <option value="All Categories">All Categories</option>
                {INITIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            {/* Price Range Filter */}
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Price Range</label>
              <select
                value={selectedPriceRange}
                onChange={(e) => setSelectedPriceRange(e.target.value)}
                className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
              >
                <option value="all">Any Price</option>
                <option value="under_10k">Under ₹10,000</option>
                <option value="10k_25k">₹10,000 - ₹25,000</option>
                <option value="25k_plus">₹25,000+</option>
              </select>
            </div>

            {/* Rating Filter */}
            <div>
              <label className="block text-stone-600 font-semibold mb-1">Minimum Rating</label>
              <select
                value={selectedRating}
                onChange={(e) => setSelectedRating(Number(e.target.value))}
                className="w-full p-2 bg-stone-50 border border-stone-200 rounded-lg text-xs"
              >
                <option value={0}>Any Rating</option>
                <option value={4.5}>4.5+ Stars</option>
                <option value={4.0}>4.0+ Stars</option>
              </select>
            </div>

            {/* Quick Checkbox Toggles: Availability & Verified */}
            <div className="flex flex-col justify-center space-y-2 pt-2 sm:pt-0">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterAvailableOnly}
                  onChange={(e) => setFilterAvailableOnly(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500"
                />
                <span className="font-semibold text-stone-700">Available for Booking</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterVerifiedOnly}
                  onChange={(e) => setFilterVerifiedOnly(e.target.checked)}
                  className="rounded text-amber-600 focus:ring-amber-500"
                />
                <span className="font-semibold text-stone-700 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
                  <span>Verified Only</span>
                </span>
              </label>
            </div>
          </div>
        )}
      </div>

      {/* RESULTS DISPLAY ACCORDING TO ACTIVE TAB */}

      {/* 1. TEAMS SECTION */}
      {(activeTab === 'all' || activeTab === 'teams') && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-extrabold text-stone-900">
                Teams & Troupes ({filteredTeams.length})
              </h2>
            </div>
          </div>

          {filteredTeams.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredTeams.map((team) => (
                <TeamCard
                  key={team.id}
                  team={team}
                  onSelect={onSelectTeam}
                  onBook={onBookTeam}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-stone-200">
              <Users className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h3 className="font-bold text-stone-700 text-sm">No teams match your selected filters.</h3>
              <p className="text-xs text-stone-500 mt-1">Try resetting or broadening your district or tradition filter.</p>
            </div>
          )}
        </section>
      )}

      {/* 2. ARTISTS SECTION */}
      {(activeTab === 'all' || activeTab === 'artists') && onSelectArtist && onBookArtist && (
        <section className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Music className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-extrabold text-stone-900">
                Individual Artists ({filteredArtists.length})
              </h2>
            </div>
          </div>

          {filteredArtists.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredArtists.map((artist) => (
                <ArtistCard
                  key={artist.id}
                  artist={artist}
                  onSelect={onSelectArtist}
                  onBook={onBookArtist}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-stone-200">
              <Music className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h3 className="font-bold text-stone-700 text-sm">No artists found in this district.</h3>
              <p className="text-xs text-stone-500 mt-1">Try selecting All Odisha to discover artists state-wide.</p>
            </div>
          )}
        </section>
      )}

      {/* 3. CREATORS SECTION */}
      {(activeTab === 'all' || activeTab === 'creators') && (
        <section className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-extrabold text-stone-900">
                Cultural Creators & YouTubers ({filteredCreators.length})
              </h2>
            </div>
          </div>

          {filteredCreators.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCreators.map((creator) => (
                <CreatorCard
                  key={creator.id}
                  creator={creator}
                  onSelect={onSelectCreator || (() => {})}
                  onSupport={onSupportCreator || (() => {})}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-stone-200">
              <Sparkles className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h3 className="font-bold text-stone-700 text-sm">No creators found matching your search.</h3>
            </div>
          )}
        </section>
      )}

      {/* 4. VIDEOS SECTION */}
      {(activeTab === 'all' || activeTab === 'videos') && onPlayVideo && (
        <section className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Video className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-extrabold text-stone-900">
                Devotional & Folk Videos ({filteredVideos.length})
              </h2>
            </div>
          </div>

          {filteredVideos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredVideos.map((video) => (
                <VideoCard
                  key={video.id}
                  video={video}
                  onPlay={onPlayVideo}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-stone-200">
              <Video className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h3 className="font-bold text-stone-700 text-sm">No videos found.</h3>
            </div>
          )}
        </section>
      )}

      {/* 5. EVENTS SECTION */}
      {(activeTab === 'all' || activeTab === 'events') && onSelectEvent && (
        <section className="space-y-3 pt-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-amber-600" />
              <h2 className="text-base font-extrabold text-stone-900">
                Cultural Events & Melas ({filteredEvents.length})
              </h2>
            </div>
          </div>

          {filteredEvents.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredEvents.map((event) => (
                <EventCard key={event.id} event={event} onSelect={onSelectEvent} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-stone-200">
              <Calendar className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h3 className="font-bold text-stone-700 text-sm">No events found.</h3>
              <p className="text-xs text-stone-500 mt-1">Check back later for new festival listings in this area.</p>
            </div>
          )}
        </section>
      )}

      {/* REGISTRATION MODAL FOR NEW TEAMS */}
      <Modal
        isOpen={isRegisterModalOpen}
        onClose={() => setIsRegisterModalOpen(false)}
        title="Register Team, Danda, Krushnaguru or Troupe"
        maxWidth="lg"
      >
        <form onSubmit={handleRegisterTeam} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Troupe / Team Name *
              </label>
              <input
                type="text"
                required
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="e.g. Sri Radha Krishna Sankirtana Mandali"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Team Type *
              </label>
              <select
                value={newTeamType}
                onChange={(e) => setNewTeamType(e.target.value as TeamType)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              >
                {TEAM_TYPES_CONFIG.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label} ({t.description})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Tagline</label>
            <input
              type="text"
              value={newTagline}
              onChange={(e) => setNewTagline(e.target.value)}
              placeholder="e.g. Devotional Akhanda Kirtan and Ashtapadi recitals"
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">District *</label>
              <select
                value={newDistrictId}
                onChange={(e) => {
                  setNewDistrictId(e.target.value);
                  const availableTowns = getTownsForDistrict(e.target.value);
                  setNewTown(availableTowns[0] || 'Main Town');
                }}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              >
                {ODISHA_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} District
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Town / Village *</label>
              <select
                value={newTown}
                onChange={(e) => setNewTown(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              >
                {getTownsForDistrict(newDistrictId).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Lead Singer / Director
              </label>
              <input
                type="text"
                value={newLead}
                onChange={(e) => setNewLead(e.target.value)}
                placeholder="e.g. Pandit Biswanath Dash"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Members Count
              </label>
              <input
                type="number"
                value={newMembersCount}
                onChange={(e) => setNewMembersCount(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Starting Fee (₹)
              </label>
              <input
                type="number"
                value={newPrice}
                onChange={(e) => setNewPrice(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Share performance history, awards, instruments used..."
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsRegisterModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Register Troupe
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default TeamsView;
