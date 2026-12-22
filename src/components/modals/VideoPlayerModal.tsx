import React, { useEffect, useRef, useState } from 'react';
import {
  Youtube,
  Heart,
  Share2,
  Flag,
  MapPin,
  Calendar,
  AlertCircle,
  Lock,
  Film,
  Eye,
  ExternalLink,
} from 'lucide-react';
import { VideoContent } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import {
  DEFAULT_VIDEO_THUMBNAIL,
  formatRelativeDate,
  formatUploadDate,
  formatViewsCount,
  getCanonicalYouTubeUrl,
  getYouTubeThumbnailUrl,
  parseYouTubeVideoId,
} from '../../config/media';
import { YouTubeEmbedPlayer } from '../common/YouTubeEmbedPlayer';
import type { CreatorProfileTarget } from './CreatorProfileModal';

interface VideoPlayerModalProps {
  video: VideoContent | null;
  isOpen: boolean;
  onClose: () => void;
  liked?: boolean;
  onLike?: (video: VideoContent) => void;
  onShare?: (video: VideoContent) => void;
  onReport?: (video: VideoContent) => void;
  onOpenCreator?: (creator: CreatorProfileTarget) => void;
  onGenuineView?: (video: VideoContent) => void;
  relatedVideos?: VideoContent[];
  onSelectRelated?: (video: VideoContent) => void;
}

function getInitials(name: string): string {
  const parts = (name || 'C').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  video,
  isOpen,
  onClose,
  liked = false,
  onLike,
  onShare,
  onReport,
  onOpenCreator,
  onGenuineView,
  relatedVideos = [],
  onSelectRelated,
}) => {
  const [playbackError, setPlaybackError] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [brokenRelatedIds, setBrokenRelatedIds] = useState<Set<string>>(new Set());
  const viewReportedForIdRef = useRef<string | null>(null);
  const onGenuineViewRef = useRef(onGenuineView);

  const resolvedYouTubeId = video
    ? video.youtubeVideoId || parseYouTubeVideoId(video.videoUrl || '')
    : null;

  useEffect(() => {
    onGenuineViewRef.current = onGenuineView;
  }, [onGenuineView]);

  useEffect(() => {
    setPlaybackError(false);
    setAvatarFailed(false);
    viewReportedForIdRef.current = null;
  }, [video?.id, isOpen]);

  const handleGenuinePlaybackStart = () => {
    if (!video || viewReportedForIdRef.current === video.id) return;
    viewReportedForIdRef.current = video.id;
    onGenuineViewRef.current?.(video);
  };

  if (!video) return null;

  const creatorLabel = video.ownerName || video.creatorName || 'COATC Member';
  const creatorAvatar = video.creatorPhotoURL || '';
  const locationLabel = [video.town, video.district].filter(Boolean).join(', ');
  const externalYouTubeHref = resolvedYouTubeId
    ? getCanonicalYouTubeUrl(resolvedYouTubeId)
    : null;

  const handleHtml5Play = () => {
    if (viewReportedForIdRef.current !== video.id) {
      viewReportedForIdRef.current = video.id;
      onGenuineView?.(video);
    }
  };

  const handleOpenCreator = () => {
    if (!onOpenCreator) return;
    onOpenCreator({
      ownerId: video.ownerId || video.creatorId || '',
      ownerName: creatorLabel,
      photoURL: creatorAvatar || undefined,
      district: video.district,
      town: video.town,
    });
  };

  const handleShare = () => {
    if (onShare) {
      onShare(video);
      return;
    }
    const shareUrl = `${window.location.origin}${window.location.pathname}`;
    if (navigator.share) {
      navigator
        .share({
          title: video.title,
          text: `Watch on COATC: ${video.title}`,
          url: shareUrl,
        })
        .catch(() => {});
    } else {
      navigator.clipboard?.writeText(shareUrl).catch(() => {});
    }
  };

  const hasRelated = relatedVideos.length > 0 && Boolean(onSelectRelated);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={video.title}
      maxWidth={hasRelated ? '6xl' : '4xl'}
    >
      <div
        className={`grid grid-cols-1 gap-5 ${
          hasRelated ? 'lg:grid-cols-3 lg:gap-6' : ''
        }`}
      >
        {/* Main Player Column */}
        <div className={hasRelated ? 'lg:col-span-2 space-y-4 min-w-0' : 'space-y-4 min-w-0'}>
          {/* Responsive 16:9 Embedded Player (Android, iPhone, Desktop & Mobile Chrome) */}
          <div className="relative aspect-video w-full bg-black rounded-xl overflow-hidden shadow-inner">
            {resolvedYouTubeId ? (
              <YouTubeEmbedPlayer
                key={resolvedYouTubeId}
                videoId={resolvedYouTubeId}
                title={video.title}
                onPlayStart={handleGenuinePlaybackStart}
              />
            ) : playbackError ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-stone-200 space-y-2">
                <AlertCircle className="w-8 h-8 text-amber-400" />
                <p className="text-xs font-bold">Unable to play this video</p>
                <p className="text-[11px] text-stone-400 max-w-sm">
                  The video link may be invalid, private, or removed.
                </p>
              </div>
            ) : (
              /* Legacy fallback for any existing non-YouTube HTTPS video record */
              <video
                key={video.videoUrl}
                src={video.videoUrl}
                poster={video.thumbnailUrl || DEFAULT_VIDEO_THUMBNAIL}
                controls
                playsInline
                preload="none"
                onPlay={handleHtml5Play}
                onError={() => setPlaybackError(true)}
                className="w-full h-full object-contain"
              />
            )}
          </div>

          {/* Title & Inline Metadata */}
          <div className="space-y-2">
            <h2 className="font-display font-bold text-base sm:text-lg text-stone-900 leading-snug">
              {video.title}
            </h2>

            <div className="flex items-center gap-x-2 gap-y-1 text-xs text-stone-500 flex-wrap tabular-nums">
              <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                <Eye className="w-3.5 h-3.5 text-stone-400" />
                {formatViewsCount(video.viewsCount)}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-stone-400" />
                {formatUploadDate(video.createdAt)}
              </span>
              {video.category && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{video.category}</span>
                </>
              )}
              {locationLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-stone-400" />
                    {locationLabel}
                  </span>
                </>
              )}
              {video.visibility === 'private' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-stone-800 font-semibold">
                    <Lock className="w-3 h-3" />
                    Private
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Clickable Creator Row & Engagement Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-y border-stone-100">
            <button
              type="button"
              onClick={handleOpenCreator}
              disabled={!onOpenCreator}
              className={`flex items-center gap-3 text-left min-w-0 group ${
                onOpenCreator ? 'cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-amber-600 to-amber-800 text-white font-display font-bold text-xs flex items-center justify-center shrink-0">
                {creatorAvatar && !avatarFailed ? (
                  <img
                    src={creatorAvatar}
                    alt={creatorLabel}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{getInitials(creatorLabel)}</span>
                )}
              </div>
              <div className="min-w-0">
                <p
                  className={`font-display font-bold text-sm text-stone-900 truncate ${
                    onOpenCreator ? 'group-hover:text-amber-700 group-hover:underline' : ''
                  }`}
                >
                  {creatorLabel}
                </p>
                <p className="text-[11px] text-stone-500 truncate">
                  {onOpenCreator
                    ? 'View creator profile & videos'
                    : video.district || 'COATC Member'}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2 flex-wrap">
              {onLike && (
                <Button
                  variant={liked ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => onLike(video)}
                  className="min-h-[40px] flex items-center gap-1.5 tabular-nums"
                >
                  <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-white' : ''}`} />
                  <span>{video.likesCount || 0}</span>
                </Button>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={handleShare}
                className="min-h-[40px] flex items-center gap-1.5"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </Button>

              {externalYouTubeHref && (
                <a
                  href={externalYouTubeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3 rounded-xl border border-stone-200 hover:bg-stone-50 text-xs font-semibold text-stone-700 inline-flex items-center gap-1.5 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-red-600" />
                  <span>YouTube</span>
                </a>
              )}

              {onReport && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onReport(video)}
                  className="min-h-[40px] flex items-center gap-1.5 text-rose-600 border-rose-200 hover:bg-rose-50"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Report</span>
                </Button>
              )}
            </div>
          </div>

          {/* Description */}
          {video.description && (
            <div className="text-xs text-stone-700 leading-relaxed bg-stone-50 p-3.5 rounded-xl border border-stone-100 whitespace-pre-wrap">
              {video.description}
            </div>
          )}

          {/* Playback Source Note */}
          {resolvedYouTubeId ? (
            <p className="text-[11px] text-stone-500 flex items-center gap-1.5">
              <Youtube className="w-3.5 h-3.5 text-red-600 shrink-0" />
              <span>
                Playing via YouTube embed with standard playback controls — works free on Android, iPhone & desktop without Firebase Storage.
              </span>
            </p>
          ) : (
            <p className="text-[11px] text-stone-500 flex items-center gap-1.5">
              <Film className="w-3.5 h-3.5 text-stone-500 shrink-0" />
              <span>Legacy external video link. Tap play to stream with mobile controls.</span>
            </p>
          )}
        </div>

        {/* Related Videos Column (Right sidebar on desktop, stacked below on mobile) */}
        {hasRelated && (
          <aside className="space-y-3 lg:border-l lg:border-stone-100 lg:pl-5">
            <h3 className="font-display font-bold text-sm text-stone-900">
              Related Videos
            </h3>
            <div className="space-y-2.5 lg:max-h-[540px] lg:overflow-y-auto lg:pr-1">
              {relatedVideos.map((rel) => {
                const relYtId = rel.youtubeVideoId || parseYouTubeVideoId(rel.videoUrl || '');
                const relThumb =
                  rel.thumbnailUrl && !brokenRelatedIds.has(rel.id)
                    ? rel.thumbnailUrl
                    : relYtId
                    ? getYouTubeThumbnailUrl(relYtId)
                    : '';
                const relCreator = rel.ownerName || rel.creatorName || 'COATC Member';
                return (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onSelectRelated?.(rel)}
                    className="w-full text-left flex gap-2.5 group rounded-xl p-1.5 -mx-1.5 hover:bg-stone-50 transition-colors"
                  >
                    <div className="relative w-36 aspect-video rounded-lg overflow-hidden bg-stone-900 shrink-0">
                      {relThumb && !brokenRelatedIds.has(rel.id) ? (
                        <img
                          src={relThumb}
                          alt={rel.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenRelatedIds((prev) => {
                              const next = new Set(prev);
                              next.add(rel.id);
                              return next;
                            })
                          }
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-stone-800 flex items-center justify-center text-stone-500">
                          <Film className="w-5 h-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="font-display font-semibold text-xs text-stone-900 group-hover:text-amber-700 line-clamp-2 leading-snug">
                        {rel.title}
                      </p>
                      <p className="text-[11px] text-stone-500 truncate">{relCreator}</p>
                      <p className="text-[10px] text-stone-400 tabular-nums">
                        {formatViewsCount(rel.viewsCount)} · {formatRelativeDate(rel.createdAt)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        )}
      </div>
    </Modal>
  );
};
