import React, { useState } from 'react';
import { AuthProvider } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { BottomNavigation } from './components/layout/BottomNavigation';
import { ExploreView } from './components/views/ExploreView';
import { TeamsView } from './components/views/TeamsView';
import { VideosView } from './components/views/VideosView';
import { EventsView } from './components/views/EventsView';
import { CreatorsView } from './components/views/CreatorsView';
import { RewardsPoolView } from './components/views/RewardsPoolView';
import { DashboardView } from './components/views/DashboardView';
import { AdminView } from './components/views/AdminView';

// Modals
import { AuthModal } from './components/auth/AuthModal';
import { TeamProfileModal } from './components/modals/TeamProfileModal';
import { ArtistProfileModal } from './components/modals/ArtistProfileModal';
import { BookingModal } from './components/modals/BookingModal';
import { VideoPlayerModal } from './components/modals/VideoPlayerModal';
import { EventDetailModal } from './components/modals/EventDetailModal';
import { SupportCreatorModal } from './components/modals/SupportCreatorModal';

import {
  TeamProfile,
  ArtistProfile,
  VideoContent,
  COATCEvent,
  CreatorProfile,
} from './types';
import { Language } from './utils/localization';

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<string>('explore');
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signup');

  // Modal inspection targets
  const [selectedTeam, setSelectedTeam] = useState<TeamProfile | null>(null);
  const [selectedArtist, setSelectedArtist] = useState<ArtistProfile | null>(null);
  const [bookingTarget, setBookingTarget] = useState<ArtistProfile | TeamProfile | null>(null);
  const [bookingTargetType, setBookingTargetType] = useState<'artist' | 'team'>('team');
  const [activeVideo, setActiveVideo] = useState<VideoContent | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<COATCEvent | null>(null);
  const [supportCreatorTarget, setSupportCreatorTarget] = useState<CreatorProfile | null>(null);

  const toggleLang = () => {
    setLang((prev) => (prev === 'en' ? 'or' : 'en'));
  };

  const handleBookTeam = (team: TeamProfile) => {
    setBookingTarget(team);
    setBookingTargetType('team');
  };

  const handleBookArtist = (artist: ArtistProfile) => {
    setBookingTarget(artist);
    setBookingTargetType('artist');
  };

  return (
    <AuthProvider>
      <AppProvider>
        <div className="min-h-screen bg-stone-100/70 text-stone-900 flex flex-col font-sans selection:bg-amber-500 selection:text-white">
          {/* Top Desktop & Tablet Navbar with Persona Switcher */}
          <Navbar
            currentTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenAuth={(mode) => {
              setAuthMode(mode || 'signup');
              setIsAuthOpen(true);
            }}
            lang={lang}
            onToggleLang={toggleLang}
          />

          {/* Main Content Area */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-20 sm:pb-12">
            {activeTab === 'explore' && (
              <ExploreView
                onSelectTeam={setSelectedTeam}
                onBookTeam={handleBookTeam}
                onSelectArtist={setSelectedArtist}
                onBookArtist={handleBookArtist}
                onPlayVideo={setActiveVideo}
                onSelectEvent={setSelectedEvent}
                onSelectCreator={() => {
                  setActiveTab('creators');
                }}
                onSupportCreator={setSupportCreatorTarget}
                onNavigateTab={setActiveTab}
                onOpenAuth={(mode) => {
                  setAuthMode(mode || 'signup');
                  setIsAuthOpen(true);
                }}
                lang={lang}
              />
            )}

            {activeTab === 'teams' && (
              <TeamsView
                onSelectTeam={setSelectedTeam}
                onBookTeam={handleBookTeam}
                onSelectArtist={setSelectedArtist}
                onBookArtist={handleBookArtist}
                onPlayVideo={setActiveVideo}
                onSelectEvent={setSelectedEvent}
                onSelectCreator={() => {}}
                onSupportCreator={setSupportCreatorTarget}
              />
            )}

            {activeTab === 'videos' && (
              <VideosView onPlayVideo={setActiveVideo} />
            )}

            {activeTab === 'events' && (
              <EventsView onSelectEvent={setSelectedEvent} />
            )}

            {activeTab === 'creators' && (
              <CreatorsView
                onSelectCreator={() => {}}
                onSupportCreator={setSupportCreatorTarget}
              />
            )}

            {activeTab === 'rewards' && <RewardsPoolView />}

            {activeTab === 'dashboard' && <DashboardView />}

            {activeTab === 'admin' && <AdminView />}
          </main>

          {/* Mobile Bottom Navigation */}
          <BottomNavigation
            currentTab={activeTab}
            onSelectTab={setActiveTab}
            onOpenAuth={() => setIsAuthOpen(true)}
          />

          {/* Interactive Modals */}
          <AuthModal
            isOpen={isAuthOpen}
            onClose={() => setIsAuthOpen(false)}
            defaultMode={authMode}
          />

          <TeamProfileModal
            team={selectedTeam}
            isOpen={!!selectedTeam}
            onClose={() => setSelectedTeam(null)}
            onBook={handleBookTeam}
          />

          <ArtistProfileModal
            artist={selectedArtist}
            isOpen={!!selectedArtist}
            onClose={() => setSelectedArtist(null)}
            onBook={handleBookArtist}
          />

          <BookingModal
            target={bookingTarget}
            targetType={bookingTargetType}
            isOpen={!!bookingTarget}
            onClose={() => setBookingTarget(null)}
          />

          <VideoPlayerModal
            video={activeVideo}
            isOpen={!!activeVideo}
            onClose={() => setActiveVideo(null)}
          />

          <EventDetailModal
            event={selectedEvent}
            isOpen={!!selectedEvent}
            onClose={() => setSelectedEvent(null)}
            onBookTeam={() => {
              if (selectedEvent) {
                // If event has team, open booking for that team
                setBookingTarget(null);
              }
            }}
          />

          <SupportCreatorModal
            creator={supportCreatorTarget}
            isOpen={!!supportCreatorTarget}
            onClose={() => setSupportCreatorTarget(null)}
          />
        </div>
      </AppProvider>
    </AuthProvider>
  );
}
