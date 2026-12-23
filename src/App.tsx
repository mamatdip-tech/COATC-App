import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { Navbar } from './components/layout/Navbar';
import { BottomNavigation } from './components/layout/BottomNavigation';
import { ExploreView } from './components/views/ExploreView';
import { TeamsView } from './components/views/TeamsView';
import { VideosView, VideoStatsSyncEvent } from './components/views/VideosView';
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
import { ReportVideoModal } from './components/modals/ReportVideoModal';
import { EventDetailModal } from './components/modals/EventDetailModal';
import { SupportCreatorModal } from './components/modals/SupportCreatorModal';
import {
  CreatorProfileModal,
  CreatorProfileTarget,
} from './components/modals/CreatorProfileModal';

import {
  TeamProfile,
  ArtistProfile,
  VideoContent,
  COATCEvent,
  CreatorProfile,
} from './types';
import { Language } from './utils/localization';
import {
  fetchUserLikedVideoIds,
  recordUniqueVideoView,
  toggleVideoLikeAtomic,
} from './services/videoService';
import { getFriendlyFirestoreError } from './services/firebase';

function AppShell() {
  const { currentUser, userProfile, authReady, authError, clearAuthError } = useAuth();
  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<string>('explore');
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'onboarding'>('signup');

  // Modal inspection targets
  const [selectedTeam, setSelectedTeam] = useState<TeamProfile | null>(null);
  const [selectedArtist, setSelectedArtist] = useState<ArtistProfile | null>(null);
  const [bookingTarget, setBookingTarget] = useState<ArtistProfile | TeamProfile | null>(null);
  const [bookingTargetType, setBookingTargetType] = useState<'artist' | 'team'>('team');
  const [activeVideo, setActiveVideo] = useState<VideoContent | null>(null);
  const [activeVideoIsFirestore, setActiveVideoIsFirestore] = useState<boolean>(false);
  const [publicVideosPool, setPublicVideosPool] = useState<VideoContent[]>([]);
  const [likedVideoIds, setLikedVideoIds] = useState<Set<string>>(new Set());
  const [videoStatsSync, setVideoStatsSync] = useState<VideoStatsSyncEvent | null>(null);
  const [videoActionError, setVideoActionError] = useState<string | null>(null);
  const [reportTargetVideo, setReportTargetVideo] = useState<VideoContent | null>(null);
  const [selectedCreatorTarget, setSelectedCreatorTarget] =
    useState<CreatorProfileTarget | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<COATCEvent | null>(null);
  const [supportCreatorTarget, setSupportCreatorTarget] = useState<CreatorProfile | null>(null);

  // Prompt brand-new Google/Auth users whose Firestore profile needs role & district selection
  useEffect(() => {
    if (authReady && currentUser && userProfile && !userProfile.onboardingCompleted) {
      setAuthMode('onboarding');
      setIsAuthOpen(true);
    }
  }, [authReady, currentUser, userProfile]);

  // Keep user's liked Firestore video IDs loaded once for both VideosView and VideoPlayerModal
  useEffect(() => {
    let cancelled = false;
    if (!currentUser) {
      setLikedVideoIds(new Set());
      return;
    }
    fetchUserLikedVideoIds(currentUser.uid).then((ids) => {
      if (!cancelled) {
        setLikedVideoIds(new Set(ids));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  const toggleLang = () => {
    setLang((prev) => (prev === 'en' ? 'or' : 'en'));
  };

  const handleOpenAuth = (mode: 'signin' | 'signup' | 'onboarding' = 'signup') => {
    setAuthMode(mode);
    setIsAuthOpen(true);
  };

  const handleBookTeam = (team: TeamProfile) => {
    setBookingTarget(team);
    setBookingTargetType('team');
  };

  const handleBookArtist = (artist: ArtistProfile) => {
    setBookingTarget(artist);
    setBookingTargetType('artist');
  };

  const handleOpenDemoVideo = (video: VideoContent) => {
    setActiveVideoIsFirestore(false);
    setActiveVideo(video);
  };

  const handleOpenFirestoreVideo = useCallback((video: VideoContent) => {
    setActiveVideoIsFirestore(true);
    setActiveVideo(video);
  }, []);

  const handleOpenCreator = useCallback((creator: CreatorProfileTarget) => {
    if (!creator.ownerId && !creator.ownerName) return;
    setActiveVideo(null);
    setActiveVideoIsFirestore(false);
    setSelectedCreatorTarget(creator);
  }, []);

  const handlePublicVideosLoaded = useCallback((videos: VideoContent[]) => {
    setPublicVideosPool(videos);
  }, []);

  // Compute Related Videos from loaded public approved Firestore pool (zero extra Firestore reads)
  const relatedVideos = useMemo(() => {
    if (!activeVideo || !activeVideoIsFirestore) return [];
    const candidates = publicVideosPool.filter((v) => v.id !== activeVideo.id);
    if (candidates.length === 0) return [];
    return [...candidates]
      .sort((a, b) => {
        const aScore =
          (a.category === activeVideo.category ? 2 : 0) +
          (a.districtId && a.districtId === activeVideo.districtId ? 1 : 0);
        const bScore =
          (b.category === activeVideo.category ? 2 : 0) +
          (b.districtId && b.districtId === activeVideo.districtId ? 1 : 0);
        if (bScore !== aScore) return bScore - aScore;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      })
      .slice(0, 8);
  }, [activeVideo, activeVideoIsFirestore, publicVideosPool]);

  const handleToggleFirestoreVideoLike = async (video: VideoContent) => {
    if (!currentUser) {
      handleOpenAuth('signin');
      return;
    }
    setVideoActionError(null);
    const currentlyLiked = likedVideoIds.has(video.id);
    const delta = currentlyLiked ? -1 : 1;
    const optimisticCount = Math.max(0, (video.likesCount || 0) + delta);

    setLikedVideoIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(video.id);
      else next.add(video.id);
      return next;
    });
    setActiveVideo((prev) =>
      prev && prev.id === video.id ? { ...prev, likesCount: optimisticCount } : prev
    );
    setVideoStatsSync((prev) => ({
      videoId: video.id,
      likesCount: optimisticCount,
      seq: (prev?.seq || 0) + 1,
    }));

    try {
      await toggleVideoLikeAtomic(video.id, currentUser.uid, currentlyLiked);
    } catch (err: unknown) {
      const revertedCount = Math.max(0, video.likesCount || 0);
      setLikedVideoIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(video.id);
        else next.delete(video.id);
        return next;
      });
      setActiveVideo((prev) =>
        prev && prev.id === video.id ? { ...prev, likesCount: revertedCount } : prev
      );
      setVideoStatsSync((prev) => ({
        videoId: video.id,
        likesCount: revertedCount,
        seq: (prev?.seq || 0) + 1,
      }));
      setVideoActionError(getFriendlyFirestoreError(err, 'Could not update like.'));
    }
  };

  const handleGenuineView = useCallback(
    async (video: VideoContent) => {
      if (!activeVideoIsFirestore || !currentUser) return;
      const recorded = await recordUniqueVideoView(video.id, currentUser.uid);
      if (!recorded) return;

      let nextViewsCount = (video.viewsCount || 0) + 1;
      setActiveVideo((prev) => {
        if (!prev || prev.id !== video.id) return prev;
        nextViewsCount = (prev.viewsCount || 0) + 1;
        return { ...prev, viewsCount: nextViewsCount };
      });
      setVideoStatsSync((prev) => ({
        videoId: video.id,
        viewsCount: nextViewsCount,
        seq: (prev?.seq || 0) + 1,
      }));
    },
    [activeVideoIsFirestore, currentUser]
  );

  return (
    <div className="min-h-screen bg-stone-100/70 text-stone-900 flex flex-col font-sans selection:bg-amber-500 selection:text-white">
      {/* Top Desktop & Tablet Navbar */}
      <Navbar
        currentTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAuth={(mode) => handleOpenAuth(mode || 'signup')}
        lang={lang}
        onToggleLang={toggleLang}
      />

      {/* Surface any non-modal authentication, video like, or Firestore profile errors clearly */}
      {authError && !isAuthOpen && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-2xl text-xs flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button
              onClick={clearAuthError}
              className="font-bold text-red-700 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {videoActionError && (
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-4">
          <div className="bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-2xl text-xs flex items-center justify-between gap-3">
            <span>{videoActionError}</span>
            <button
              onClick={() => setVideoActionError(null)}
              className="font-bold text-red-700 hover:underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-20 sm:pb-12">
        {activeTab === 'explore' && (
          <ExploreView
            onSelectTeam={setSelectedTeam}
            onBookTeam={handleBookTeam}
            onSelectArtist={setSelectedArtist}
            onBookArtist={handleBookArtist}
            onPlayVideo={handleOpenDemoVideo}
            onSelectEvent={setSelectedEvent}
            onSelectCreator={() => {
              setActiveTab('creators');
            }}
            onSupportCreator={setSupportCreatorTarget}
            onNavigateTab={setActiveTab}
            onOpenAuth={(mode) => handleOpenAuth(mode || 'signup')}
            lang={lang}
          />
        )}

        {activeTab === 'teams' && (
          <TeamsView
            onSelectTeam={setSelectedTeam}
            onBookTeam={handleBookTeam}
            onSelectArtist={setSelectedArtist}
            onBookArtist={handleBookArtist}
            onPlayVideo={handleOpenDemoVideo}
            onSelectEvent={setSelectedEvent}
            onSelectCreator={() => {}}
            onSupportCreator={setSupportCreatorTarget}
          />
        )}

        {activeTab === 'videos' && (
          <VideosView
            onPlayVideo={handleOpenFirestoreVideo}
            onOpenCreator={handleOpenCreator}
            onOpenAuth={(mode) => handleOpenAuth(mode || 'signin')}
            likedIds={likedVideoIds}
            onToggleLike={handleToggleFirestoreVideoLike}
            statsSync={videoStatsSync}
            onLikedIdsLoaded={setLikedVideoIds}
            onPublicVideosLoaded={handlePublicVideosLoaded}
          />
        )}

        {activeTab === 'events' && <EventsView onSelectEvent={setSelectedEvent} />}

        {activeTab === 'creators' && (
          <CreatorsView
            onSelectCreator={() => {}}
            onSupportCreator={setSupportCreatorTarget}
          />
        )}

        {activeTab === 'rewards' && <RewardsPoolView />}

        {activeTab === 'dashboard' && (
          <DashboardView
            onOpenAuth={handleOpenAuth}
            onOpenAdmin={() => setActiveTab('admin')}
          />
        )}

        {activeTab === 'admin' && <AdminView />}
      </main>

      {/* Mobile Bottom Navigation */}
      <BottomNavigation
        currentTab={activeTab}
        onSelectTab={setActiveTab}
        onOpenAuth={() => handleOpenAuth('signin')}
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

      <CreatorProfileModal
        creator={selectedCreatorTarget}
        isOpen={!!selectedCreatorTarget}
        onClose={() => setSelectedCreatorTarget(null)}
        onPlayVideo={handleOpenFirestoreVideo}
        onOpenArtistProfile={setSelectedArtist}
        onOpenTeamProfile={setSelectedTeam}
        statsSync={videoStatsSync}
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
        onClose={() => {
          setActiveVideo(null);
          setActiveVideoIsFirestore(false);
        }}
        liked={activeVideo ? likedVideoIds.has(activeVideo.id) : false}
        onLike={activeVideoIsFirestore ? handleToggleFirestoreVideoLike : undefined}
        onOpenCreator={activeVideoIsFirestore ? handleOpenCreator : undefined}
        onGenuineView={activeVideoIsFirestore && currentUser ? handleGenuineView : undefined}
        relatedVideos={relatedVideos}
        onSelectRelated={handleOpenFirestoreVideo}
        onReport={(vid) => {
          setActiveVideo(null);
          setActiveVideoIsFirestore(false);
          setReportTargetVideo(vid);
        }}
      />

      <ReportVideoModal
        video={reportTargetVideo}
        isOpen={!!reportTargetVideo}
        onClose={() => setReportTargetVideo(null)}
        onOpenAuth={(mode) => handleOpenAuth(mode || 'signin')}
      />

      <EventDetailModal
        event={selectedEvent}
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBookTeam={() => {
          if (selectedEvent) {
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
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </AuthProvider>
  );
}
