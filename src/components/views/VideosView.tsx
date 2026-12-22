import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Plus,
  Youtube,
  AlertCircle,
  Film,
  RefreshCw,
  FolderOpen,
  Info,
  Trash2,
  Flame,
  Clock,
  LayoutGrid,
  ChevronDown,
  X,
} from 'lucide-react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { VideoCard } from '../cards/VideoCard';
import { VideoContent } from '../../types';
import { Button } from '../common/UIComponents';
import { Modal } from '../common/Modal';
import { VideoUploadModal } from '../modals/VideoUploadModal';
import { ReportVideoModal } from '../modals/ReportVideoModal';
import type { CreatorProfileTarget } from '../modals/CreatorProfileModal';
import { ODISHA_DISTRICTS } from '../../config/districts';
import {
  VIDEO_DISCOVERY_CATEGORIES,
  videoMatchesDiscoveryCategory,
} from '../../config/categories';
import { getFriendlyFirestoreError } from '../../services/firebase';
import {
  VideoSortOrder,
  computeTrendingScore,
  deleteVideoRecord,
  fetchPublicVideosPage,
  fetchUserLikedVideoIds,
  fetchUserVideosPage,
  recordUniqueVideoView,
  toggleVideoLikeAtomic,
} from '../../services/videoService';

export interface VideoStatsSyncEvent {
  videoId: string;
  likesCount?: number;
  viewsCount?: number;
  seq: number;
}

type FeedTab = 'all' | 'latest' | 'trending' | 'my_uploads';

const PUBLIC_PAGE_SIZE = 12;
const MY_UPLOADS_PAGE_SIZE = 24;

interface VideosViewProps {
  onPlayVideo: (video: VideoContent) => void;
  onOpenCreator?: (creator: CreatorProfileTarget) => void;
  onOpenAuth?: (mode?: 'signin' | 'signup') => void;
  likedIds?: Set<string>;
  onToggleLike?: (video: VideoContent) => Promise<void>;
  statsSync?: VideoStatsSyncEvent | null;
  onLikedIdsLoaded?: (ids: Set<string>) => void;
  onPublicVideosLoaded?: (videos: VideoContent[]) => void;
}

export const VideosView: React.FC<VideosViewProps> = ({
  onPlayVideo,
  onOpenCreator,
  onOpenAuth,
  likedIds: sharedLikedIds,
  onToggleLike,
  statsSync,
  onLikedIdsLoaded,
  onPublicVideosLoaded,
}) => {
  const { categories } = useApp();
  const { currentUser, userProfile, isAdmin } = useAuth();

  const [feedTab, setFeedTab] = useState<FeedTab>('all');
  const [publicVideos, setPublicVideos] = useState<VideoContent[]>([]);
  const [myVideos, setMyVideos] = useState<VideoContent[]>([]);
  const [localLikedIds, setLocalLikedIds] = useState<Set<string>>(new Set());
  const likedIds = sharedLikedIds ?? localLikedIds;

  // Single active inline player ID (keeps mobile scrolling fast & prevents overlapping audio)
  const [activeInlineVideoId, setActiveInlineVideoId] = useState<string | null>(null);

  // Firestore cursor pagination state (public approved videos)
  const [lastPublicDoc, setLastPublicDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMorePublic, setHasMorePublic] = useState(false);
  const [usedIndexFallback, setUsedIndexFallback] = useState(false);

  // Firestore cursor pagination state (My Uploads)
  const [lastMyDoc, setLastMyDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMoreMy, setHasMoreMy] = useState(false);

  const [loadingFeed, setLoadingFeed] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Search, category, district & sorting
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [sortOption, setSortOption] = useState<VideoSortOrder>('latest');

  // Modals
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoContent | null>(null);
  const [reportingVideo, setReportingVideo] = useState<VideoContent | null>(null);
  const [deletingVideo, setDeletingVideo] = useState<VideoContent | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Combine standard discovery categories with any extra admin-defined categories (e.g., Other)
  const discoveryCategories = useMemo(() => {
    const knownAliases = new Set<string>();
    VIDEO_DISCOVERY_CATEGORIES.forEach((c) => {
      knownAliases.add(c.label.toLowerCase());
      c.aliases.forEach((a) => knownAliases.add(a.toLowerCase()));
    });
    const extras = categories
      .filter((c) => c.trim() && !knownAliases.has(c.trim().toLowerCase()))
      .map((label) => ({
        id: label,
        label,
        aliases: [label],
      }));
    return [...VIDEO_DISCOVERY_CATEGORIES, ...extras];
  }, [categories]);

  const effectiveServerSort: VideoSortOrder =
    feedTab === 'trending'
      ? 'most_viewed'
      : feedTab === 'latest'
      ? 'latest'
      : sortOption === 'title_asc' || sortOption === 'trending'
      ? 'latest'
      : sortOption;

  const loadVideos = useCallback(async () => {
    setLoadingFeed(true);
    setFeedError(null);
    setActiveInlineVideoId(null);
    try {
      const page = await fetchPublicVideosPage({
        pageSize: PUBLIC_PAGE_SIZE,
        lastDoc: null,
        sortBy: effectiveServerSort,
      });
      setPublicVideos(page.videos);
      setLastPublicDoc(page.lastDoc);
      setHasMorePublic(page.hasMore);
      setUsedIndexFallback(page.usedIndexFallback);
      onPublicVideosLoaded?.(page.videos);

      if (currentUser) {
        const [minePage, likes] = await Promise.all([
          fetchUserVideosPage(currentUser.uid, { pageSize: MY_UPLOADS_PAGE_SIZE, lastDoc: null }),
          fetchUserLikedVideoIds(currentUser.uid),
        ]);
        setMyVideos(minePage.videos);
        setLastMyDoc(minePage.lastDoc);
        setHasMoreMy(minePage.hasMore);
        const likeSet = new Set(likes);
        setLocalLikedIds(likeSet);
        onLikedIdsLoaded?.(likeSet);
      } else {
        setMyVideos([]);
        setLastMyDoc(null);
        setHasMoreMy(false);
        const emptySet = new Set<string>();
        setLocalLikedIds(emptySet);
        onLikedIdsLoaded?.(emptySet);
      }
    } catch (err: unknown) {
      setFeedError(
        getFriendlyFirestoreError(
          err,
          'Could not load videos from Firestore. Please check your connection and Firestore rules.'
        )
      );
    } finally {
      setLoadingFeed(false);
    }
  }, [currentUser, effectiveServerSort, onLikedIdsLoaded, onPublicVideosLoaded]);

  const handleLoadMore = useCallback(async () => {
    if (loadingMore || loadingFeed) return;

    if (feedTab === 'my_uploads') {
      if (!currentUser || !hasMoreMy || !lastMyDoc) return;
      setLoadingMore(true);
      setFeedError(null);
      try {
        const page = await fetchUserVideosPage(currentUser.uid, {
          pageSize: MY_UPLOADS_PAGE_SIZE,
          lastDoc: lastMyDoc,
        });
        setMyVideos((prev) => {
          const seen = new Set(prev.map((v) => v.id));
          return [...prev, ...page.videos.filter((v) => !seen.has(v.id))];
        });
        setLastMyDoc(page.lastDoc);
        setHasMoreMy(page.hasMore);
      } catch (err: unknown) {
        setFeedError(getFriendlyFirestoreError(err, 'Could not load more uploads.'));
      } finally {
        setLoadingMore(false);
      }
      return;
    }

    if (!hasMorePublic || !lastPublicDoc) return;
    setLoadingMore(true);
    setFeedError(null);
    try {
      const page = await fetchPublicVideosPage({
        pageSize: PUBLIC_PAGE_SIZE,
        lastDoc: lastPublicDoc,
        sortBy: effectiveServerSort,
        forceNoOrderIndex: usedIndexFallback,
      });
      setPublicVideos((prev) => {
        const seen = new Set(prev.map((v) => v.id));
        const merged = [...prev, ...page.videos.filter((v) => !seen.has(v.id))];
        onPublicVideosLoaded?.(merged);
        return merged;
      });
      setLastPublicDoc(page.lastDoc);
      setHasMorePublic(page.hasMore);
      if (page.usedIndexFallback) {
        setUsedIndexFallback(true);
      }
    } catch (err: unknown) {
      setFeedError(
        getFriendlyFirestoreError(err, 'Could not load more videos. Please try again.')
      );
    } finally {
      setLoadingMore(false);
    }
  }, [
    currentUser,
    effectiveServerSort,
    feedTab,
    hasMoreMy,
    hasMorePublic,
    lastMyDoc,
    lastPublicDoc,
    loadingFeed,
    loadingMore,
    onPublicVideosLoaded,
    usedIndexFallback,
  ]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

  const canLoadMoreActiveTab = feedTab === 'my_uploads' ? hasMoreMy : hasMorePublic;

  // Automatic Infinite Scroll via IntersectionObserver (with manual Load More button as fallback)
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !canLoadMoreActiveTab || loadingFeed || loadingMore) return;
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void handleLoadMore();
        }
      },
      { rootMargin: '320px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [canLoadMoreActiveTab, loadingFeed, loadingMore, handleLoadMore]);

  // Keep feed card like and view counts synchronized with VideoPlayerModal & CreatorProfileModal
  useEffect(() => {
    if (!statsSync) return;
    const patch = (list: VideoContent[]) =>
      list.map((v) =>
        v.id === statsSync.videoId
          ? {
              ...v,
              likesCount: statsSync.likesCount ?? v.likesCount,
              viewsCount: statsSync.viewsCount ?? v.viewsCount,
            }
          : v
      );
    setPublicVideos((prev) => {
      const next = patch(prev);
      onPublicVideosLoaded?.(next);
      return next;
    });
    setMyVideos(patch);
  }, [statsSync, onPublicVideosLoaded]);

  const handleInlineGenuineView = useCallback(
    async (video: VideoContent) => {
      if (!currentUser) return;
      const recorded = await recordUniqueVideoView(video.id, currentUser.uid);
      if (!recorded) return;
      const inc = (list: VideoContent[]) =>
        list.map((v) =>
          v.id === video.id ? { ...v, viewsCount: (v.viewsCount || 0) + 1 } : v
        );
      setPublicVideos((prev) => {
        const next = inc(prev);
        onPublicVideosLoaded?.(next);
        return next;
      });
      setMyVideos(inc);
    },
    [currentUser, onPublicVideosLoaded]
  );

  const activeList = feedTab === 'my_uploads' ? myVideos : publicVideos;

  const filteredAndSortedVideos = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = activeList.filter((v) => {
      const matchSearch =
        !q ||
        v.title.toLowerCase().includes(q) ||
        (v.description || '').toLowerCase().includes(q) ||
        (v.ownerName || v.creatorName || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q) ||
        (v.town || '').toLowerCase().includes(q) ||
        (v.district || '').toLowerCase().includes(q) ||
        (v.youtubeVideoId || '').toLowerCase().includes(q);
      const matchCategory = videoMatchesDiscoveryCategory(v.category, categoryFilter);
      const matchDistrict = districtFilter === 'all' || v.districtId === districtFilter;
      return matchSearch && matchCategory && matchDistrict;
    });

    const sorted = [...filtered];
    const effectiveSort: VideoSortOrder =
      feedTab === 'trending' && sortOption === 'latest' ? 'trending' : sortOption;

    if (effectiveSort === 'trending') {
      sorted.sort((a, b) => {
        const diff = computeTrendingScore(b) - computeTrendingScore(a);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } else if (effectiveSort === 'oldest') {
      sorted.sort((a, b) => (a.createdAt || '').localeCompare(b.createdAt || ''));
    } else if (effectiveSort === 'most_viewed') {
      sorted.sort((a, b) => {
        const diff = (b.viewsCount || 0) - (a.viewsCount || 0);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } else if (effectiveSort === 'most_liked') {
      sorted.sort((a, b) => {
        const diff = (b.likesCount || 0) - (a.likesCount || 0);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } else if (effectiveSort === 'title_asc') {
      sorted.sort((a, b) => (a.title || '').localeCompare(b.title || ''));
    } else {
      sorted.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }

    return sorted;
  }, [activeList, search, categoryFilter, districtFilter, feedTab, sortOption]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryFilter !== 'all' ||
    districtFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setDistrictFilter('all');
  };

  const handleOpenUpload = () => {
    if (!currentUser || !userProfile) {
      onOpenAuth?.('signin');
      return;
    }
    setEditingVideo(null);
    setIsUploadOpen(true);
  };

  const handleEdit = (video: VideoContent) => {
    setActiveInlineVideoId(null);
    setEditingVideo(video);
    setIsUploadOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingVideo) return;
    setDeleteBusy(true);
    setFeedError(null);
    try {
      await deleteVideoRecord(deletingVideo);
      if (activeInlineVideoId === deletingVideo.id) {
        setActiveInlineVideoId(null);
      }
      setActionMsg(`Deleted "${deletingVideo.title}".`);
      setDeletingVideo(null);
      await loadVideos();
    } catch (err: unknown) {
      setFeedError(getFriendlyFirestoreError(err, 'Failed to delete video.'));
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleLike = async (video: VideoContent) => {
    if (onToggleLike) {
      await onToggleLike(video);
      return;
    }
    if (!currentUser) {
      onOpenAuth?.('signin');
      return;
    }
    const currentlyLiked = likedIds.has(video.id);
    setLocalLikedIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(video.id);
      else next.add(video.id);
      return next;
    });

    const delta = currentlyLiked ? -1 : 1;
    const patchList = (list: VideoContent[]) =>
      list.map((v) =>
        v.id === video.id ? { ...v, likesCount: Math.max(0, (v.likesCount || 0) + delta) } : v
      );
    setPublicVideos(patchList);
    setMyVideos(patchList);

    try {
      await toggleVideoLikeAtomic(video.id, currentUser.uid, currentlyLiked);
    } catch (err) {
      setLocalLikedIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(video.id);
        else next.delete(video.id);
        return next;
      });
      await loadVideos();
      setFeedError(getFriendlyFirestoreError(err, 'Could not update like.'));
    }
  };

  const handleShare = (video: VideoContent) => {
    const shareUrl = `${window.location.origin}${window.location.pathname}`;
    if (navigator.share) {
      navigator
        .share({
          title: video.title,
          text: `Watch "${video.title}" on COATC`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard
        ?.writeText(`${video.title} - ${shareUrl}`)
        .then(() => setActionMsg('Video link copied to clipboard!'))
        .catch(() => setActionMsg('Share this page URL to share the video.'));
    }
  };

  const handleTabChange = (nextTab: FeedTab) => {
    setFeedTab(nextTab);
    setActiveInlineVideoId(null);
    if (nextTab === 'trending') {
      setSortOption('trending');
    } else if (nextTab === 'latest') {
      setSortOption('latest');
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-stone-900 tracking-tight">
            COATC Videos
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Discover talent. Connect communities. Celebrate Odisha.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto w-full sm:w-auto">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadVideos()}
            disabled={loadingFeed}
            className="min-h-[42px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </Button>
          <Button
            variant="primary"
            onClick={handleOpenUpload}
            className="min-h-[42px] flex-1 sm:flex-none flex items-center justify-center gap-1.5 font-bold whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add YouTube Video</span>
          </Button>
        </div>
      </div>

      {/* YouTube-Powered Free Playback Notice */}
      <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-[11px] text-stone-600 flex items-start gap-2">
        <Youtube className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
        <span>
          Tap any video to play directly inside COATC via responsive YouTube embeds — no Firebase Storage required and no fixed video count limit. Videos with embedding disabled offer a one-tap Watch on YouTube fallback.
        </span>
      </div>

      {/* Feedback / Error Banners */}
      {actionMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span>{actionMsg}</span>
          <button
            type="button"
            onClick={() => setActionMsg(null)}
            className="font-bold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {feedError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <span>{feedError}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedError(null)}
            className="font-bold hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Feed Tabs (single-line scrollable on mobile) */}
      <div className="flex items-center gap-1 border-b border-stone-200 overflow-x-auto text-xs font-bold">
        <button
          type="button"
          onClick={() => handleTabChange('all')}
          className={`min-h-[44px] px-3.5 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            feedTab === 'all'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
          <span>All Videos</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('latest')}
          className={`min-h-[44px] px-3.5 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            feedTab === 'latest'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>Latest</span>
        </button>

        <button
          type="button"
          onClick={() => handleTabChange('trending')}
          className={`min-h-[44px] px-3.5 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
            feedTab === 'trending'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>Trending</span>
        </button>

        {currentUser && (
          <button
            type="button"
            onClick={() => handleTabChange('my_uploads')}
            className={`min-h-[44px] px-3.5 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              feedTab === 'my_uploads'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              My Uploads ({myVideos.length}
              {hasMoreMy ? '+' : ''})
            </span>
          </button>
        )}
      </div>

      {/* Horizontal Category Filter Bar */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Video categories"
      >
        {discoveryCategories.map((cat) => {
          const active = categoryFilter === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setCategoryFilter(cat.id)}
              className={`min-h-[38px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                active
                  ? 'bg-stone-900 text-white border-stone-900'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-50 hover:border-stone-300'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Search, District & Sort Bar */}
      <div className="bg-white p-3 rounded-2xl border border-stone-200/80 shadow-xs space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, creator, description, district, or YouTube ID..."
            className="w-full min-h-[42px] pl-9 pr-8 py-2 text-xs border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="p-1 text-stone-400 hover:text-stone-700 absolute right-2 top-2.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            aria-label="Filter by Odisha district"
            className="min-h-[42px] flex-1 sm:flex-none text-xs px-3 py-2 border border-stone-200 rounded-xl bg-white outline-none focus:border-amber-400"
          >
            <option value="all">All 30 Districts</option>
            {ODISHA_DISTRICTS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={sortOption}
            onChange={(e) => setSortOption(e.target.value as VideoSortOrder)}
            aria-label="Sort videos"
            className="min-h-[42px] flex-1 sm:flex-none text-xs px-3 py-2 border border-stone-200 rounded-xl bg-white outline-none focus:border-amber-400"
          >
            <option value="latest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="trending">Trending</option>
            <option value="most_viewed">Most Viewed</option>
            <option value="most_liked">Most Liked</option>
            <option value="title_asc">Title (A–Z)</option>
          </select>
        </div>
      </div>

      {/* Subtle note if Firestore composite index is not created yet */}
      {feedTab !== 'my_uploads' && usedIndexFallback && (
        <p className="text-[11px] text-stone-500 flex items-center gap-1.5 px-1">
          <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>
            Scrolling uses index-free pagination so all approved videos remain accessible. Add composite indexes in Firebase Console for server-side sorting across large libraries.
          </span>
        </p>
      )}

      {/* Results count & Clear Filters */}
      {!loadingFeed && (hasActiveFilters || feedTab === 'trending' || activeList.length > 0) && (
        <div className="flex items-center justify-between gap-2 text-xs text-stone-500 px-1">
          <span className="tabular-nums">
            Showing <strong className="text-stone-800">{filteredAndSortedVideos.length}</strong>{' '}
            {filteredAndSortedVideos.length === 1 ? 'video' : 'videos'}
            {canLoadMoreActiveTab ? ' loaded (scroll for more)' : ''}
            {feedTab === 'trending' ? ' · ranked by views & likes' : ''}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-amber-700 font-semibold hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* Responsive Feed Grid: 1 col mobile, 2 sm, 3 lg, 4 xl */}
      {loadingFeed ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-stone-200 overflow-hidden animate-pulse"
            >
              <div className="aspect-video w-full bg-stone-200" />
              <div className="p-3.5 flex gap-3">
                <div className="w-9 h-9 rounded-full bg-stone-200 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 bg-stone-200 rounded w-5/6" />
                  <div className="h-3 bg-stone-100 rounded w-1/2" />
                  <div className="h-2.5 bg-stone-100 rounded w-2/3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredAndSortedVideos.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {filteredAndSortedVideos.map((video) => {
              const isOwner = Boolean(
                currentUser &&
                  (video.ownerId === currentUser.uid || video.creatorId === currentUser.uid)
              );
              const canManage = isOwner || isAdmin;
              return (
                <VideoCard
                  key={video.id}
                  video={video}
                  isInlinePlaying={activeInlineVideoId === video.id}
                  onToggleInlinePlay={(target) =>
                    setActiveInlineVideoId(target ? target.id : null)
                  }
                  onGenuineView={currentUser ? handleInlineGenuineView : undefined}
                  onPlay={(v) => {
                    setActiveInlineVideoId(null);
                    onPlayVideo(v);
                  }}
                  onOpenCreator={onOpenCreator}
                  liked={likedIds.has(video.id)}
                  onLike={handleLike}
                  onShare={handleShare}
                  onReport={
                    currentUser ? (v) => setReportingVideo(v) : () => onOpenAuth?.('signin')
                  }
                  onEdit={canManage ? handleEdit : undefined}
                  onDelete={canManage ? (v) => setDeletingVideo(v) : undefined}
                  showStatusBadges={feedTab === 'my_uploads' || isOwner || isAdmin}
                />
              );
            })}
          </div>

          {/* Infinite Scroll Sentinel + Manual Load More Fallback */}
          {canLoadMoreActiveTab && (
            <div ref={sentinelRef} className="pt-4 flex justify-center">
              <Button
                variant="outline"
                onClick={() => void handleLoadMore()}
                disabled={loadingMore}
                className="min-h-[44px] px-6 flex items-center gap-2 font-semibold"
              >
                {loadingMore ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Loading more videos...</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-4 h-4" />
                    <span>Load More Videos</span>
                  </>
                )}
              </Button>
            </div>
          )}

          {!canLoadMoreActiveTab && activeList.length > PUBLIC_PAGE_SIZE && (
            <p className="text-center text-[11px] text-stone-400 pt-3 tabular-nums">
              All {activeList.length} videos loaded.
            </p>
          )}
        </>
      ) : (
        <div className="bg-white rounded-3xl border border-dashed border-stone-300 p-10 text-center space-y-3">
          <Film className="w-10 h-10 text-stone-300 mx-auto" />
          <h3 className="font-bold text-sm text-stone-800">
            {hasActiveFilters
              ? 'No videos match your current filters'
              : feedTab === 'my_uploads'
              ? 'You have not added any YouTube videos yet'
              : 'No approved public videos yet'}
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            {hasActiveFilters
              ? 'Try clearing your search term, category, or district filter to see more COATC videos.'
              : feedTab === 'my_uploads'
              ? 'Add YouTube video links individually or in bulk to build your COATC video library.'
              : 'Published videos appear here automatically once set to Public and approved by an administrator.'}
          </p>
          <div className="flex items-center justify-center gap-2 flex-wrap">
            {hasActiveFilters && (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear Filters
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={handleOpenUpload}>
              <Plus className="w-3.5 h-3.5 mr-1" />
              <span>{currentUser ? 'Add YouTube Video' : 'Sign In to Add Video'}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Add / Edit YouTube Video Modal (unlimited links, Firestore only) */}
      <VideoUploadModal
        isOpen={isUploadOpen}
        onClose={() => {
          setIsUploadOpen(false);
          setEditingVideo(null);
        }}
        categories={categories}
        editingVideo={editingVideo}
        onSaved={() => {
          void loadVideos();
          if (!editingVideo && currentUser && !isAdmin) {
            setFeedTab('my_uploads');
          }
        }}
      />

      {/* Report Modal */}
      <ReportVideoModal
        video={reportingVideo}
        isOpen={Boolean(reportingVideo)}
        onClose={() => setReportingVideo(null)}
        onOpenAuth={onOpenAuth}
      />

      {/* Delete Confirmation Modal (no window.confirm) */}
      <Modal
        isOpen={Boolean(deletingVideo)}
        onClose={() => !deleteBusy && setDeletingVideo(null)}
        title="Delete Video"
        maxWidth="sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-stone-600 leading-relaxed">
            Are you sure you want to permanently delete{' '}
            <strong className="text-stone-900">"{deletingVideo?.title}"</strong>? This removes its
            video record from Firestore.
          </p>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={deleteBusy}
              onClick={() => setDeletingVideo(null)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={deleteBusy}
              onClick={handleConfirmDelete}
              className="bg-rose-600 hover:bg-rose-700 flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deleteBusy ? 'Deleting...' : 'Delete'}</span>
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
