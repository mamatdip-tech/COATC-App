import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Youtube,
  ShieldCheck,
  AlertTriangle,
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
import { MEDIA_LIMITS } from '../../config/media';
import {
  StorageAvailability,
  checkStorageAvailability,
  getFriendlyFirestoreError,
} from '../../services/firebase';
import {
  computeTrendingScore,
  deleteVideoRecord,
  fetchPublicVideosPage,
  fetchUserLikedVideoIds,
  fetchUserVideos,
  toggleVideoLikeAtomic,
} from '../../services/videoService';

export interface VideoStatsSyncEvent {
  videoId: string;
  likesCount?: number;
  viewsCount?: number;
  seq: number;
}

type FeedTab = 'all' | 'latest' | 'trending' | 'my_uploads';
type SortOption = 'latest' | 'most_viewed' | 'most_liked';

const PUBLIC_PAGE_SIZE = 12;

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
  const { currentUser, userProfile } = useAuth();

  const [feedTab, setFeedTab] = useState<FeedTab>('all');
  const [publicVideos, setPublicVideos] = useState<VideoContent[]>([]);
  const [myVideos, setMyVideos] = useState<VideoContent[]>([]);
  const [localLikedIds, setLocalLikedIds] = useState<Set<string>>(new Set());
  const likedIds = sharedLikedIds ?? localLikedIds;

  // Firestore pagination state (public approved videos only)
  const [lastPublicDoc, setLastPublicDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMorePublic, setHasMorePublic] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [usedIndexFallback, setUsedIndexFallback] = useState(false);

  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [storageStatus, setStorageStatus] = useState<StorageAvailability>('checking');

  // Search & discovery filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'youtube' | 'original'>('all');
  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [sortOption, setSortOption] = useState<SortOption>('latest');

  // Modals
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [editingVideo, setEditingVideo] = useState<VideoContent | null>(null);
  const [reportingVideo, setReportingVideo] = useState<VideoContent | null>(null);
  const [deletingVideo, setDeletingVideo] = useState<VideoContent | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const loadStorageStatus = useCallback(async () => {
    const status = await checkStorageAvailability();
    setStorageStatus(status);
  }, []);

  const loadVideos = useCallback(async () => {
    setLoadingFeed(true);
    setFeedError(null);
    try {
      const page = await fetchPublicVideosPage({
        pageSize: PUBLIC_PAGE_SIZE,
        lastDoc: null,
      });
      setPublicVideos(page.videos);
      setLastPublicDoc(page.lastDoc);
      setHasMorePublic(page.hasMore);
      setUsedIndexFallback(page.usedIndexFallback);
      onPublicVideosLoaded?.(page.videos);

      if (currentUser) {
        const [mine, likes] = await Promise.all([
          fetchUserVideos(currentUser.uid),
          fetchUserLikedVideoIds(currentUser.uid),
        ]);
        setMyVideos(mine);
        const likeSet = new Set(likes);
        setLocalLikedIds(likeSet);
        onLikedIdsLoaded?.(likeSet);
      } else {
        setMyVideos([]);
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
  }, [currentUser, onLikedIdsLoaded, onPublicVideosLoaded]);

  const handleLoadMore = async () => {
    if (loadingMore || !hasMorePublic || !lastPublicDoc) return;
    setLoadingMore(true);
    setFeedError(null);
    try {
      const page = await fetchPublicVideosPage({
        pageSize: PUBLIC_PAGE_SIZE,
        lastDoc: lastPublicDoc,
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
  };

  useEffect(() => {
    void loadStorageStatus();
  }, [loadStorageStatus]);

  useEffect(() => {
    void loadVideos();
  }, [loadVideos]);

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

  const activeList = feedTab === 'my_uploads' ? myVideos : publicVideos;

  const filteredAndSortedVideos = useMemo(() => {
    const q = search.trim().toLowerCase();

    const filtered = activeList.filter((v) => {
      const matchSearch =
        !q ||
        v.title.toLowerCase().includes(q) ||
        (v.ownerName || v.creatorName || '').toLowerCase().includes(q) ||
        (v.category || '').toLowerCase().includes(q) ||
        (v.town || '').toLowerCase().includes(q) ||
        (v.district || '').toLowerCase().includes(q);
      const matchCategory = videoMatchesDiscoveryCategory(v.category, categoryFilter);
      const matchSource = sourceFilter === 'all' || v.sourceType === sourceFilter;
      const matchDistrict = districtFilter === 'all' || v.districtId === districtFilter;
      return matchSearch && matchCategory && matchSource && matchDistrict;
    });

    const sorted = [...filtered];
    if (feedTab === 'trending') {
      sorted.sort((a, b) => {
        const diff = computeTrendingScore(b) - computeTrendingScore(a);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } else if (feedTab === 'latest') {
      sorted.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    } else if (sortOption === 'most_viewed') {
      sorted.sort((a, b) => {
        const diff = (b.viewsCount || 0) - (a.viewsCount || 0);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } else if (sortOption === 'most_liked') {
      sorted.sort((a, b) => {
        const diff = (b.likesCount || 0) - (a.likesCount || 0);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    } else {
      sorted.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }

    return sorted;
  }, [activeList, search, categoryFilter, sourceFilter, districtFilter, feedTab, sortOption]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    categoryFilter !== 'all' ||
    sourceFilter !== 'all' ||
    districtFilter !== 'all';

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setSourceFilter('all');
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
    setEditingVideo(video);
    setIsUploadOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deletingVideo) return;
    setDeleteBusy(true);
    setFeedError(null);
    try {
      await deleteVideoRecord(deletingVideo);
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
            <span>Upload Video</span>
          </Button>
        </div>
      </div>

      {/* Spark Free Plan / Cost Protection & Storage Status Banner */}
      {storageStatus === 'not_provisioned' ? (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5">
            <p className="font-bold">Spark Free Plan Notice: Firebase Storage Not Activated</p>
            <p className="text-[11px] text-amber-800/90 leading-relaxed">
              The Storage bucket returned <strong>404 Not Found</strong>. COATC stays strictly on the free plan with zero billing. Publish videos right now using <strong>1–10 YouTube Links</strong> or direct HTTPS MP4 URLs.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-[11px] text-stone-600 flex items-start gap-2">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Free-plan limits: max {MEDIA_LIMITS.maxVideoSizeMB} MB per MP4 upload · up to{' '}
            {MEDIA_LIMITS.maxVideosPerUser} videos per account. YouTube links save storage bandwidth.
          </span>
        </div>
      )}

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
          onClick={() => setFeedTab('all')}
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
          onClick={() => setFeedTab('latest')}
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
          onClick={() => setFeedTab('trending')}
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
            onClick={() => setFeedTab('my_uploads')}
            className={`min-h-[44px] px-3.5 border-b-2 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              feedTab === 'my_uploads'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              My Uploads ({myVideos.length}/{MEDIA_LIMITS.maxVideosPerUser})
            </span>
          </button>
        )}
      </div>

      {/* Horizontal 13-Category Filter Bar */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Video categories"
      >
        {VIDEO_DISCOVERY_CATEGORIES.map((cat) => {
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

      {/* Search, District, Sort & Source Filter Bar */}
      <div className="bg-white p-3 rounded-2xl border border-stone-200/80 shadow-xs space-y-2.5 lg:space-y-0 lg:flex lg:items-center lg:gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by video title, artist, team, or creator..."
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

          {feedTab === 'all' && (
            <select
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value as SortOption)}
              aria-label="Sort videos"
              className="min-h-[42px] flex-1 sm:flex-none text-xs px-3 py-2 border border-stone-200 rounded-xl bg-white outline-none focus:border-amber-400"
            >
              <option value="latest">Latest</option>
              <option value="most_viewed">Most Viewed</option>
              <option value="most_liked">Most Liked</option>
            </select>
          )}

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSourceFilter('all')}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                sourceFilter === 'all'
                  ? 'bg-amber-600 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('youtube')}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                sourceFilter === 'youtube'
                  ? 'bg-red-600 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Youtube className="w-3.5 h-3.5" />
              <span>YouTube</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceFilter('original')}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                sourceFilter === 'original'
                  ? 'bg-emerald-700 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>MP4</span>
            </button>
          </div>
        </div>
      </div>

      {/* Subtle note if Firestore composite index is not created yet */}
      {feedTab !== 'my_uploads' && usedIndexFallback && (
        <p className="text-[11px] text-stone-500 flex items-center gap-1.5 px-1">
          <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>
            Showing up to 36 approved public videos. Add the composite index (visibility, status, createdAt) in Firebase Console to enable full Load More pagination.
          </span>
        </p>
      )}

      {/* Results count & Clear Filters */}
      {!loadingFeed && (hasActiveFilters || feedTab === 'trending') && (
        <div className="flex items-center justify-between gap-2 text-xs text-stone-500 px-1">
          <span className="tabular-nums">
            Showing <strong className="text-stone-800">{filteredAndSortedVideos.length}</strong>{' '}
            {filteredAndSortedVideos.length === 1 ? 'video' : 'videos'}
            {feedTab === 'trending' ? ' ranked by views & likes' : ''}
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
              return (
                <VideoCard
                  key={video.id}
                  video={video}
                  onPlay={onPlayVideo}
                  onOpenCreator={onOpenCreator}
                  liked={likedIds.has(video.id)}
                  onLike={handleLike}
                  onShare={handleShare}
                  onReport={
                    currentUser ? (v) => setReportingVideo(v) : () => onOpenAuth?.('signin')
                  }
                  onEdit={isOwner ? handleEdit : undefined}
                  onDelete={isOwner ? (v) => setDeletingVideo(v) : undefined}
                  showStatusBadges={feedTab === 'my_uploads' || isOwner}
                />
              );
            })}
          </div>

          {/* Firestore Cursor Pagination */}
          {feedTab !== 'my_uploads' && hasMorePublic && (
            <div className="pt-4 flex justify-center">
              <Button
                variant="outline"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="min-h-[44px] px-6 flex items-center gap-2 font-semibold"
              >
                {loadingMore ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Loading more...</span>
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
        </>
      ) : (
        <div className="bg-white rounded-3xl border border-dashed border-stone-300 p-10 text-center space-y-3">
          <Film className="w-10 h-10 text-stone-300 mx-auto" />
          <h3 className="font-bold text-sm text-stone-800">
            {hasActiveFilters
              ? 'No videos match your current filters'
              : feedTab === 'my_uploads'
              ? 'You have not uploaded any videos yet'
              : 'No approved public videos yet'}
          </h3>
          <p className="text-xs text-stone-500 max-w-sm mx-auto">
            {hasActiveFilters
              ? 'Try clearing your search term, category, district, or source filter to see more COATC videos.'
              : feedTab === 'my_uploads'
              ? 'Share 1–10 YouTube video links or an MP4 URL to start building your COATC video library.'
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
              <span>{currentUser ? 'Upload Video' : 'Sign In to Upload'}</span>
            </Button>
          </div>
        </div>
      )}

      {/* Upload / Edit Modal (preserves 1–10 YouTube batch upload, Gallery MP4, Direct MP4 URL) */}
      <VideoUploadModal
        isOpen={isUploadOpen}
        onClose={() => {
          setIsUploadOpen(false);
          setEditingVideo(null);
        }}
        categories={categories}
        storageStatus={storageStatus}
        editingVideo={editingVideo}
        onSaved={() => {
          void loadVideos();
          if (!editingVideo && currentUser) {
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
            Firestore record
            {deletingVideo?.storagePath ? ' and uploaded MP4 file from Storage' : ''}.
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
