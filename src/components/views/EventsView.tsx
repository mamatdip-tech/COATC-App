import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { EventCard } from '../cards/EventCard';
import { COATCEvent } from '../../types';
import { Search, MapPin, Plus, Calendar, Sparkles } from 'lucide-react';
import { Button } from '../common/UIComponents';
import { ODISHA_DISTRICTS, getTownsForDistrict } from '../../config/districts';
import { Modal } from '../common/Modal';
import { useAuth } from '../../context/AuthContext';

interface EventsViewProps {
  onSelectEvent: (event: COATCEvent) => void;
}

export const EventsView: React.FC<EventsViewProps> = ({ onSelectEvent }) => {
  const { events, createEvent, categories, teams, artists } = useApp();
  const { userProfile } = useAuth();

  const [search, setSearch] = useState('');
  const [selectedDistrict, setSelectedDistrict] = useState('All Odisha');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // New Event Form State
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [targetType, setTargetType] = useState<'team' | 'artist'>('team');
  const [selectedTargetId, setSelectedTargetId] = useState(teams[0]?.id || '');
  const [newCategory, setNewCategory] = useState('Odia Kirtan');
  const [newDate, setNewDate] = useState('2026-11-20');
  const [newTime, setNewTime] = useState('06:00 PM');
  const [newVenue, setNewVenue] = useState('');
  const [newDistrictId, setNewDistrictId] = useState('puri');
  const [newTown, setNewTown] = useState('Puri');
  const [audience, setAudience] = useState(1000);
  const [isFree, setIsFree] = useState(true);
  const [ticketPrice, setTicketPrice] = useState(0);

  const filteredEvents = events.filter((ev) => {
    const q = search.toLowerCase().trim();
    const matchSearch =
      !q ||
      ev.title.toLowerCase().includes(q) ||
      ev.venue.toLowerCase().includes(q) ||
      ev.town?.toLowerCase().includes(q) ||
      ev.districtName?.toLowerCase().includes(q) ||
      (ev.district && ev.district.toLowerCase().includes(q));

    const matchDistrict =
      selectedDistrict === 'All Odisha' ||
      ev.districtName?.toLowerCase() === selectedDistrict.toLowerCase() ||
      ev.district?.toLowerCase() === selectedDistrict.toLowerCase();

    return matchSearch && matchDistrict;
  });

  const handleDistrictChange = (dId: string) => {
    setNewDistrictId(dId);
    const towns = getTownsForDistrict(dId);
    setNewTown(towns[0] || 'Main Town');
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle) return;

    const districtObj = ODISHA_DISTRICTS.find((d) => d.id === newDistrictId);
    const districtName = districtObj ? districtObj.name : 'Puri';

    const performerName =
      targetType === 'team'
        ? teams.find((t) => t.id === selectedTargetId)?.name || 'Performing Troupe'
        : artists.find((a) => a.id === selectedTargetId)?.name || 'Featured Artist';

    createEvent({
      organizerId: userProfile?.id || `org-${Date.now()}`,
      organizerName: userProfile?.displayName || 'Community Cultural Samiti',
      title: newTitle,
      description: newDesc || `${newTitle} in celebration of Odisha cultural heritage.`,
      teamOrArtistType: targetType,
      teamOrArtistId: selectedTargetId,
      teamOrArtistName: performerName,
      category: newCategory,
      eventDate: newDate,
      eventTime: newTime,
      venue: newVenue || `${newTown} Mandap`,
      districtId: newDistrictId,
      districtName,
      town: newTown,
      imageURL:
        'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&w=1200&q=80',
      expectedAudience: Number(audience) || 500,
      isFreeEntry: isFree,
      ticketPrice: isFree ? 0 : Number(ticketPrice),
      status: 'upcoming',
      isDemo: true,
      // Backward compatibility
      kirtanTeamId: targetType === 'team' ? selectedTargetId : undefined,
      kirtanTeamName: targetType === 'team' ? performerName : undefined,
      location: newTown,
      district: districtName,
    });

    setIsCreateModalOpen(false);
    setNewTitle('');
    setNewDesc('');
    setNewVenue('');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-700 via-orange-600 to-amber-800 rounded-3xl p-6 sm:p-8 text-white shadow-md flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xs text-xs font-bold text-amber-100">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Odisha Festivals & Stage Recitals</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Cultural Events, Melas & Bhajan Sandhyas
          </h1>
          <p className="text-amber-100 text-xs sm:text-sm">
            Discover upcoming Kirtan gatherings, Danda Jatra melas, Krushnaguru recitals, and temple
            festivals across all 30 districts of Odisha.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-white text-amber-900 hover:bg-amber-50 font-bold shadow-md flex items-center gap-1.5 text-xs py-2 px-4 shrink-0"
        >
          <Plus className="w-4 h-4 text-amber-600" />
          <span>Publish Event</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-xs flex flex-col sm:flex-row gap-3">
        <div className="flex-1 relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search events by festival name, venue, or town..."
            className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm outline-none"
          />
        </div>

        <div className="sm:w-64 relative">
          <MapPin className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
          <select
            value={selectedDistrict}
            onChange={(e) => setSelectedDistrict(e.target.value)}
            className="w-full pl-9 pr-3 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm outline-none"
          >
            <option value="All Odisha">All Odisha (30 Districts)</option>
            {ODISHA_DISTRICTS.map((d) => (
              <option key={d.id} value={d.name}>
                {d.name} District
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Events Grid */}
      {filteredEvents.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredEvents.map((event) => (
            <EventCard key={event.id} event={event} onSelect={onSelectEvent} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl p-10 text-center border border-dashed border-stone-200">
          <Calendar className="w-10 h-10 text-stone-300 mx-auto mb-2" />
          <h3 className="font-bold text-stone-700 text-sm">No events found in this selection</h3>
          <p className="text-xs text-stone-500 mt-1">Try switching to 'All Odisha' or publishing a new event.</p>
        </div>
      )}

      {/* PUBLISH EVENT MODAL */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Publish Cultural Event / Bhajan Sandhya"
        maxWidth="lg"
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Event / Festival Title *
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Mahashivaratri Akhanda Bhajan & Kirtan"
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Performer Type
              </label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as 'team' | 'artist')}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
              >
                <option value="team">Performing Troupe / Mandali</option>
                <option value="artist">Individual Artist</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Select Performing Group / Artist
              </label>
              <select
                value={selectedTargetId}
                onChange={(e) => setSelectedTargetId(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
              >
                {targetType === 'team'
                  ? teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.districtName || t.location})
                      </option>
                    ))
                  : artists.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.districtName})
                      </option>
                    ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Event Date</label>
              <input
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Time</label>
              <input
                type="text"
                value={newTime}
                onChange={(e) => setNewTime(e.target.value)}
                placeholder="e.g. 06:30 PM"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                District (All 30 Districts)
              </label>
              <select
                value={newDistrictId}
                onChange={(e) => handleDistrictChange(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
              >
                {ODISHA_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Town / City</label>
              <input
                type="text"
                required
                value={newTown}
                onChange={(e) => setNewTown(e.target.value)}
                placeholder="e.g. Puri, Bhubaneswar"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Specific Venue Mandap</label>
            <input
              type="text"
              required
              value={newVenue}
              onChange={(e) => setNewVenue(e.target.value)}
              placeholder="e.g. Gundicha Mandir Complex, Grand Road"
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Description & Programme Schedule</label>
            <textarea
              rows={3}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Provide event details, special Gayakas participating, prasada distribution..."
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => setIsCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              type="submit"
              className="py-2.5 px-5 font-bold shadow-md"
            >
              Publish Event on COATC
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default EventsView;
