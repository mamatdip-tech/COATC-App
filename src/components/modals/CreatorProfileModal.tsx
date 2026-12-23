import React, { useEffect, useState } from 'react';
import {
  MapPin,
  CheckCircle2,
  ExternalLink,
  Film,
  Users,
  AlertCircle,
  Play,
  Youtube,
  ShieldCheck,
} from 'lucide-react';
import { ArtistProfile, CreatorProfile, TeamProfile, VideoContent } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { fetchCreatorPublicVideos } from '../../services/videoService';
import { formatRelativeDate, formatViewsCount } from '../../config/media';
import { useApp } from '../../context/AppContext';
import { getFriendlyFirestoreError } from '../../services/firebase';
import { isRecordEffectivelyVerified } from '../../services/adminService';

export interface CreatorProfileTarget {
  ownerId: string;
  ownerName: string;
  photoURL?: string;
  district?: string;
  town?: string;
}

interface CreatorProfileModalProps {
  creator: CreatorProfileTarget | null;
  isOpen: boolean;
  onClose: () => void;
  onPlayVideo: (video: VideoContent) => void;
  onOpenArtistProfile?: (artist: ArtistProfile) => void;
  onOpenTeamProfile?: (team: TeamProfile) => void;
  statsSync?: { videoId: string; likesCount?: number; viewsCount?: number; seq: number } | null;
}

function getInitials(name: string): string {
  const parts = (name || 'C').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const CreatorProfileModal: React.FC<CreatorProfileModalProps> = ({
  creator,
  isOpen,
  onClose,
  onPlayVideo,
  onOpenArtistProfile,
  onOpenTeamProfile,
  statsSync,
}) => {
  const { artists, teams, creators: directoryCreators } = useApp();
  const [videos, setVideos] = useState<VideoContent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [brokenThumbs, setBrokenThumbs] = useState<Set<string>>(new Set());

  useEffect(() => {
    setAvatarFailed(false);
    setBrokenThumbs(new Set());
  }, [creator?.ownerId, isOpen]);

  useEffect(() => {
    if (!isOpen || !creator?.ownerId) {
      setVideos([]);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchCreatorPublicVideos(creator.ownerId, 24)
      .then((list) => {
        if (!cancelled) {
          setVideos(list);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            getFriendlyFirestoreError(
              err,
              'Could not load this creator’s approved public videos.'
            )
          );
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, creator?.ownerId]);

  useEffect(() => {
    if (!statsSync) return;
    setVideos((prev) =>
      prev.map((v) =>
        v.id === statsSync.videoId
          ? {
              ...v,
              likesCount: statsSync.likesCount ?? v.likesCount,
              viewsCount: statsSync.viewsCount ?? v.viewsCount,
            }
          : v
      )
    );
  }, [statsSync]);

  if (!creator) return null;

  // Enrich strictly from public directory records (never reads private users/{uid} PII)
  const normalizedName = creator.ownerName.trim().toLowerCase();
  const matchedArtist: ArtistProfile | undefined = artists.find(
    (a) => a.ownerId === creator.ownerId || a.name.trim().toLowerCase() === normalizedName
  );
  const matchedTeam: TeamProfile | undefined = teams.find(
    (t) => t.ownerId === creator.ownerId || t.name.trim().toLowerCase() === normalizedName
  );
  const matchedCreator: CreatorProfile | undefined = directoryCreators.find(
    (c) => c.userId === creator.ownerId || c.name.trim().toLowerCase() === normalizedName
  );

  const displayName =
    matchedTeam?.name || matchedArtist?.name || matchedCreator?.name || creator.ownerName || 'COATC Creator';
  const avatarUrl =
    creator.photoURL ||
    matchedCreator?.photoURL ||
    matchedArtist?.photoURL ||
    matchedTeam?.photoURL ||
    '';
  const locationLabel = [
    creator.town || matchedTeam?.town || matchedArtist?.town || matchedCreator?.town || '',
    creator.district ||
      matchedTeam?.districtName ||
      matchedTeam?.district ||
      matchedArtist?.districtName ||
      matchedCreator?.districtName ||
      '',
  ]
    .filter(Boolean)
    .join(', ');
  const bio =
    matchedTeam?.description ||
    matchedTeam?.tagline ||
    matchedArtist?.bio ||
    matchedCreator?.bio ||
    '';
  const isVerified =
    isRecordEffectivelyVerified(matchedTeam) ||
    isRecordEffectivelyVerified(matchedArtist) ||
    isRecordEffectivelyVerified(matchedCreator);
  const followersCount =
    matchedCreator?.followersCount || matchedTeam?.followersCount || matchedArtist?.followersCount || 0;
  const externalYoutubeUrl =
    matchedCreator?.youtubeChannelUrl ||
    matchedArtist?.socialLinks?.youtube ||
    matchedTeam?.socialLinks?.youtube ||
    '';
  const totalViews = videos.reduce((sum, v) => sum + (v.viewsCount || 0), 0);

  const handleThumbError = (id: string) => {
    setBrokenThumbs((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Creator Profile" maxWidth="4xl">
      <div className="space-y-5">
        {/* Public Creator Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-stone-200">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-gradient-to-br from-amber-600 to-amber-800 text-white flex items-center justify-center shrink-0 shadow-sm font-display font-bold text-xl">
            {avatarUrl && !avatarFailed ? (
              <img
                src={avatarUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <span>{getInitials(displayName)}</span>
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display font-bold text-xl text-stone-900 truncate">
                {displayName}
              </h2>
              {isVerified && (
                <CheckCircle2
                  className="w-4 h-4 text-emerald-600 shrink-0"
                  aria-label="Verified COATC profile"
                />
              )}
            </div>

            <div className="flex items-center gap-x-2 gap-y-1 text-xs text-stone-500 flex-wrap tabular-nums">
              {locationLabel && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  {locationLabel}
                </span>
              )}
              {locationLabel && <span aria-hidden="true">·</span>}
              <span>
                {videos.length} {videos.length === 1 ? 'public video' : 'public videos'}
              </span>
              {totalViews > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{formatViewsCount(totalViews)}</span>
                </>
              )}
              {followersCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-stone-400" />
                    {followersCount.toLocaleString('en-IN')} followers
                  </span>
                </>
              )}
            </div>

            {bio && (
              <p className="text-xs text-stone-600 leading-relaxed line-clamp-3 max-w-2xl">
                {bio}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {matchedTeam && onOpenTeamProfile && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenTeamProfile(matchedTeam);
                }}
              >
                View Team
              </Button>
            )}
            {!matchedTeam && matchedArtist && onOpenArtistProfile && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  onOpenArtistProfile(matchedArtist);
                }}
              >
                View Artist
              </Button>
            )}
            {externalYoutubeUrl && (
              <a
                href={externalYoutubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>YouTube</span>
              </a>
            )}
          </div>
        </div>

        {/* Public Approved Videos */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display font-bold text-sm text-stone-900">
              Approved Public Videos
            </h3>
            <span className="text-[11px] text-stone-500">
              Only public, approved COATC videos are shown
            </span>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <div key={i} className="space-y-2 animate-pulse">
                  <div className="aspect-video w-full bg-stone-200 rounded-xl" />
                  <div className="h-3.5 bg-stone-200 rounded w-3/4" />
                  <div className="h-3 bg-stone-100 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : videos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {videos.map((video) => {
                const isBroken = brokenThumbs.has(video.id) || !video.thumbnailUrl;
                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onPlayVideo(video);
                    }}
                    className="group text-left rounded-xl overflow-hidden border border-stone-200 bg-white hover:border-amber-300 transition-all"
                  >
                    <div className="relative aspect-video w-full bg-stone-900 overflow-hidden">
                      {!isBroken ? (
                        <img
                          src={video.thumbnailUrl}
                          alt={video.title}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => handleThumbError(video.id)}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-stone-800 to-stone-950 flex flex-col items-center justify-center text-stone-400 gap-1">
                          <Film className="w-7 h-7" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-black/20 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                        <div className="w-10 h-10 rounded-full bg-amber-600/90 text-white flex items-center justify-center shadow-md pl-0.5">
                          <Play className="w-5 h-5 fill-current" />
                        </div>
                      </div>

                      <div className="absolute top-2 left-2">
                        {video.sourceType === 'youtube' ? (
                          <span className="bg-red-600/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                            <Youtube className="w-3 h-3" />
                            YouTube
                          </span>
                        ) : (
                          <span className="bg-emerald-700/90 text-white text-[10px] font-bold px-1.5 py-0.5 rounded inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            MP4
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3 space-y-1">
                      <h4 className="font-display font-semibold text-sm text-stone-900 group-hover:text-amber-700 line-clamp-2 leading-snug">
                        {video.title}
                      </h4>
                      <div className="text-[11px] text-stone-500 flex items-center gap-1.5 flex-wrap tabular-nums">
                        <span>{formatViewsCount(video.viewsCount)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeDate(video.createdAt)}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : !error ? (
            <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center space-y-2">
              <Film className="w-8 h-8 text-stone-300 mx-auto" />
              <p className="text-xs font-semibold text-stone-700">No approved public videos yet</p>
              <p className="text-[11px] text-stone-500">
                Videos from {displayName} will appear here once approved and set to Public.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </Modal>
  );
};
