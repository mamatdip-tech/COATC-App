import React, { useState } from 'react';
import { Play, Heart, Bookmark, Share2, Youtube, ShieldCheck, Eye, Clock, Sparkles } from 'lucide-react';
import { VideoContent } from '../../types';
import { Card, Badge, Button } from '../common/UIComponents';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

interface VideoCardProps {
  video: VideoContent;
  onPlay: (video: VideoContent) => void;
}

export const VideoCard: React.FC<VideoCardProps> = ({ video, onPlay }) => {
  const { toggleLike, isLiked, toggleSave, isSaved } = useApp();
  const { userProfile } = useAuth();

  const liked = userProfile ? isLiked(video.id, userProfile.id) : false;
  const saved = userProfile ? isSaved(video.id, userProfile.id) : false;

  const handleLike = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userProfile) return alert('Please sign in or select a demo persona to like videos.');
    toggleLike(video.id, userProfile.id);
  };

  const handleSave = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userProfile) return alert('Please sign in or select a demo persona to save videos.');
    toggleSave(video.id, userProfile.id);
  };

  const handleShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (navigator.share) {
      navigator.share({
        title: video.title,
        text: `Watch Odia Kirtan: ${video.title}`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      alert('Video link copied to clipboard!');
    }
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const remainingSec = sec % 60;
    return `${mins}:${remainingSec < 10 ? '0' : ''}${remainingSec}`;
  };

  return (
    <Card
      onClick={() => onPlay(video)}
      className="group overflow-hidden flex flex-col justify-between hover:border-amber-300 transition-all"
      id={`video-card-${video.id}`}
    >
      <div>
        {/* Thumbnail & Video Badges */}
        <div className="relative h-44 w-full bg-stone-900 overflow-hidden cursor-pointer">
          <img
            src={video.thumbnailUrl}
            alt={video.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 opacity-90"
            loading="lazy"
          />

          {/* Dark gradient */}
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-transparent to-black/20" />

          {/* Play Button Overlay */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-12 h-12 rounded-full bg-amber-600/90 text-white flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-amber-500 transition-all pl-0.5">
              <Play className="w-6 h-6 fill-current" />
            </div>
          </div>

          {/* Type Badge: YouTube vs Original Content */}
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap">
            {video.sourceType === 'youtube' ? (
              <span className="bg-red-600/90 text-white text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 backdrop-blur-xs">
                <Youtube className="w-3 h-3" />
                YouTube Embed
              </span>
            ) : (
              <span className="bg-emerald-700/90 text-white text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 backdrop-blur-xs">
                <ShieldCheck className="w-3 h-3 text-emerald-300" />
                Original Upload
              </span>
            )}

            {video.isMonetizable && (
              <span className="bg-amber-500/90 text-stone-950 text-[10px] font-black px-1.5 py-0.5 rounded flex items-center gap-0.5">
                <Sparkles className="w-3 h-3" />
                Eligible
              </span>
            )}
          </div>

          {/* Duration */}
          <div className="absolute bottom-2.5 right-2.5 bg-black/80 backdrop-blur-xs text-white text-[11px] font-medium px-1.5 py-0.5 rounded">
            {formatSeconds(video.durationSeconds)}
          </div>
        </div>

        {/* Info */}
        <div className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display font-semibold text-sm text-stone-900 group-hover:text-amber-700 transition-colors line-clamp-2 leading-snug">
              {video.title}
            </h3>
          </div>

          {/* Creator tag */}
          <p className="text-xs text-stone-500 mt-1 font-medium truncate">
            by {video.creatorName}
          </p>

          {/* Metrics row */}
          <div className="flex items-center gap-3 text-[11px] text-stone-500 mt-2.5">
            <span className="flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-stone-400" />
              {video.viewsCount.toLocaleString()} views
            </span>
            <span className="text-stone-300">•</span>
            <span className="flex items-center gap-1 text-emerald-700 font-medium">
              <Sparkles className="w-3 h-3" />
              {video.qualifiedViewsCount.toLocaleString()} qualified
            </span>
          </div>
        </div>
      </div>

      {/* Interaction Footer */}
      <div className="px-3.5 pb-3 pt-1 border-t border-stone-100 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button
            onClick={handleLike}
            className={`p-1.5 rounded-lg flex items-center gap-1 text-xs transition-colors ${
              liked
                ? 'bg-rose-50 text-rose-600 font-bold'
                : 'text-stone-500 hover:bg-stone-100'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
            <span>{video.likesCount}</span>
          </button>

          <button
            onClick={handleSave}
            className={`p-1.5 rounded-lg flex items-center gap-1 text-xs transition-colors ${
              saved
                ? 'bg-amber-50 text-amber-700 font-bold'
                : 'text-stone-500 hover:bg-stone-100'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
            <span>{video.savesCount}</span>
          </button>
        </div>

        <button
          onClick={handleShare}
          className="p-1.5 text-stone-500 hover:bg-stone-100 rounded-lg transition-colors"
          title="Share Video"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>
    </Card>
  );
};
