import React, { useState } from 'react';
import {
  Play,
  Heart,
  Share2,
  Youtube,
  ShieldCheck,
  Flag,
  Pencil,
  Trash2,
  Lock,
  Globe,
  Film,
  Maximize2,
  X,
} from 'lucide-react';
import { VideoContent } from '../../types';
import { formatRelativeDate, formatViewsCount, parseYouTubeVideoId } from '../../config/media';
import { YouTubeEmbedPlayer } from '../common/YouTubeEmbedPlayer';
import type { CreatorProfileTarget } from '../modals/CreatorProfileModal';

interface VideoCardProps {
  video: VideoContent;
  onPlay: (video: VideoContent) => void;
  isInlinePlaying?: boolean;
  onToggleInlinePlay?: (video: VideoContent | null) => void;
  onGenuineView?: (video: VideoContent) => void;
  onOpenCreator?: (creator: CreatorProfileTarget) => void;
  liked?: boolean;
  onLike?: (video: VideoContent) => void;
  onShare?: (video: VideoContent) => void;
  onReport?: (video: VideoContent) => void;
  onEdit?: (video: VideoContent) => void;
  onDelete?: (video: VideoContent) => void;
  showStatusBadges?: boolean;
}

const STATUS_STYLES: Record<string, string> = {
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  removed: 'bg-stone-100 text-stone-600 border-stone-200',
};

function getInitials(name: string): string {
  const parts = (name || 'C').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const VideoCard: React.FC<VideoCardProps> = ({
  video,
  onPlay,
  isInlinePlaying = false,
  onToggleInlinePlay,
  onGenuineView,
  onOpenCreator,
  liked = false,
  onLike,
  onShare,
  onReport,
  onEdit,
  onDelete,
  showStatusBadges = false,
}) => {
  const [thumbFailed, setThumbFailed] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const creatorLabel = video.ownerName || video.creatorName || 'COATC Member';
  const creatorAvatar = video.creatorPhotoURL || '';
  const hasValidThumb = Boolean(video.thumbnailUrl) && !thumbFailed;
  const resolvedYouTubeId =
    video.youtubeVideoId || parseYouTubeVideoId(video.videoUrl || '') || null;
  const canPlayInline = Boolean(resolvedYouTubeId && onToggleInlinePlay);

  const handleMediaClick = () => {
    if (isInlinePlaying) return;
    if (canPlayInline) {
      onToggleInlinePlay?.(video);
    } else {
      onPlay(video);
    }
  };

  const handleOpenCreator = (e: React.MouseEvent) => {
    if (!onOpenCreator) return;
    e.stopPropagation();
    onOpenCreator({
      ownerId: video.ownerId || video.creatorId || '',
      ownerName: creatorLabel,
      photoURL: creatorAvatar || undefined,
      district: video.district,
      town: video.town,
    });
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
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

  return (
    <article
      id={`video-card-${video.id}`}
      className="group bg-white rounded-2xl border border-stone-200/80 overflow-hidden flex flex-col justify-between hover:border-amber-300 hover:shadow-md transition-all"
    >
      <div>
        {/* 16:9 Media Container: Lite thumbnail until tapped, then responsive inline YouTube player */}
        {isInlinePlaying && resolvedYouTubeId ? (
          <div className="bg-stone-950">
            <YouTubeEmbedPlayer
              videoId={resolvedYouTubeId}
              title={video.title}
              autoplay
              onPlayStart={() => onGenuineView?.(video)}
            />
            <div className="px-2.5 py-1.5 bg-stone-900 flex items-center justify-between gap-2 text-[11px]">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleInlinePlay?.(null);
                  onPlay(video);
                }}
                className="text-stone-200 hover:text-white inline-flex items-center gap-1 font-semibold"
              >
                <Maximize2 className="w-3 h-3" />
                <span>Expand & Details</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleInlinePlay?.(null);
                }}
                aria-label="Close inline player"
                className="text-stone-300 hover:text-white inline-flex items-center gap-1 font-semibold"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            onClick={handleMediaClick}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleMediaClick();
              }
            }}
            aria-label={`Play ${video.title}`}
            className="relative aspect-video w-full bg-stone-900 overflow-hidden cursor-pointer"
          >
            {hasValidThumb ? (
              <img
                src={video.thumbnailUrl}
                alt={video.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setThumbFailed(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-stone-800 via-stone-900 to-amber-950 flex flex-col items-center justify-center text-stone-400 gap-1.5">
                <Film className="w-8 h-8 text-amber-500/70" />
                <span className="text-[11px] font-medium text-stone-400 px-4 text-center line-clamp-1">
                  {video.category || 'COATC Video'}
                </span>
              </div>
            )}

            {/* Subtle gradient for overlay legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/60 via-transparent to-black/15 pointer-events-none" />

            {/* Centered Play Trigger */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-12 h-12 rounded-full bg-stone-950/75 group-hover:bg-red-600 text-white flex items-center justify-center shadow-lg transition-all group-hover:scale-110 pl-0.5 backdrop-blur-xs">
                <Play className="w-5 h-5 fill-current" />
              </div>
            </div>

            {/* Minimal Source Indicator */}
            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
              {video.sourceType === 'youtube' || resolvedYouTubeId ? (
                <span className="bg-red-600/95 text-white text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 shadow-xs">
                  <Youtube className="w-3 h-3" />
                  <span>YouTube</span>
                </span>
              ) : (
                <span className="bg-emerald-700/95 text-white text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 shadow-xs">
                  <ShieldCheck className="w-3 h-3 text-emerald-200" />
                  <span>MP4</span>
                </span>
              )}
            </div>

            {/* Owner / My Uploads Visibility Indicator */}
            {showStatusBadges && (
              <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                {video.visibility === 'private' ? (
                  <span className="bg-stone-950/85 text-white text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" />
                    Private
                  </span>
                ) : (
                  <span className="bg-white/95 text-stone-800 text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                    <Globe className="w-2.5 h-2.5" />
                    Public
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* YouTube-style Info Row: Creator Avatar + Title + Inline Metadata */}
        <div className="p-3 sm:p-3.5 flex items-start gap-3">
          <button
            type="button"
            onClick={handleOpenCreator}
            disabled={!onOpenCreator}
            aria-label={`View profile of ${creatorLabel}`}
            className="w-9 h-9 rounded-full overflow-hidden bg-gradient-to-br from-amber-600 to-amber-800 text-white font-display font-bold text-xs flex items-center justify-center shrink-0 mt-0.5 hover:ring-2 hover:ring-amber-400 transition-all disabled:cursor-default disabled:hover:ring-0"
          >
            {creatorAvatar && !avatarFailed ? (
              <img
                src={creatorAvatar}
                alt={creatorLabel}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{getInitials(creatorLabel)}</span>
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1">
            <button
              type="button"
              onClick={() => onPlay(video)}
              className="text-left w-full font-display font-semibold text-sm text-stone-900 hover:text-amber-700 transition-colors line-clamp-2 leading-snug"
            >
              {video.title}
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <button
                type="button"
                onClick={handleOpenCreator}
                disabled={!onOpenCreator}
                className={`text-xs font-medium text-stone-600 truncate ${
                  onOpenCreator ? 'hover:text-amber-700 hover:underline' : 'cursor-default'
                }`}
              >
                {creatorLabel}
              </button>
              {showStatusBadges && video.status && (
                <span
                  className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border capitalize shrink-0 ${
                    STATUS_STYLES[video.status] || STATUS_STYLES.removed
                  }`}
                >
                  {video.status}
                </span>
              )}
            </div>

            {/* Zero-pill inline metadata with tabular numerals */}
            <p className="text-[11px] text-stone-500 leading-relaxed tabular-nums line-clamp-1">
              {[
                video.district || video.category,
                formatViewsCount(video.viewsCount),
                formatRelativeDate(video.createdAt),
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
      </div>

      {/* Action Footer (mobile-friendly touch targets) */}
      <div className="px-3 sm:px-3.5 pb-2.5 pt-2 border-t border-stone-100 flex items-center justify-between gap-1">
        <div className="flex items-center gap-1">
          {onLike && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onLike(video);
              }}
              aria-label={liked ? 'Unlike video' : 'Like video'}
              className={`min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs tabular-nums transition-colors ${
                liked
                  ? 'bg-rose-50 text-rose-600 font-bold'
                  : 'text-stone-600 hover:bg-stone-100 font-medium'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
              <span>{video.likesCount || 0}</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleShare}
            aria-label="Share video"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center gap-1 text-xs font-medium text-stone-500 hover:text-stone-800 hover:bg-stone-100 rounded-lg transition-colors px-2"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="sm:hidden">Share</span>
          </button>

          {onReport && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReport(video);
              }}
              aria-label="Report video"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {(onEdit || onDelete) && (
          <div className="flex items-center gap-1">
            {onEdit && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit(video);
                }}
                aria-label="Edit video"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-stone-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(video);
                }}
                aria-label="Delete video"
                className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-stone-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};
