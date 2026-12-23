import React from 'react';
import { Eye, Youtube, Sparkles, MapPin, Heart, Share2, Award } from 'lucide-react';
import { CreatorProfile } from '../../types';
import { Card, Badge, Button } from '../common/UIComponents';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { isRecordEffectivelyVerified } from '../../services/adminService';

interface CreatorCardProps {
  creator: CreatorProfile;
  onSelect: (creator: CreatorProfile) => void;
  onSupport: (creator: CreatorProfile) => void;
}

export const CreatorCard: React.FC<CreatorCardProps> = ({ creator, onSelect, onSupport }) => {
  const { toggleFollow, isFollowing } = useApp();
  const { userProfile } = useAuth();
  const following = userProfile ? isFollowing(creator.id, userProfile.id) : false;

  const handleFollow = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userProfile) return alert('Please sign in or choose a demo persona to follow creators.');
    toggleFollow(creator.id, 'creator', userProfile.id);
  };

  return (
    <Card
      onClick={() => onSelect(creator)}
      className="group overflow-hidden flex flex-col justify-between hover:border-amber-300 transition-all p-4"
      id={`creator-card-${creator.id}`}
    >
      <div>
        <div className="flex items-start gap-3.5">
          {/* Avatar with devotional amber ring */}
          <div className="relative shrink-0">
            <img
              src={creator.photoURL}
              alt={creator.name}
              className="w-16 h-16 rounded-2xl object-cover border-2 border-amber-500/80 shadow-xs"
              loading="lazy"
            />
            {isRecordEffectivelyVerified(creator) && (
              <div className="absolute -bottom-1 -right-1 bg-amber-500 text-stone-950 p-0.5 rounded-full shadow-xs">
                <Award className="w-3.5 h-3.5 fill-current" />
              </div>
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h3 className="font-display font-bold text-base text-stone-900 group-hover:text-amber-700 transition-colors truncate">
                {creator.name}
              </h3>
            </div>

            <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
              <MapPin className="w-3 h-3 text-amber-600" />
              <span>{creator.location}, Odisha</span>
            </p>

            {creator.youtubeChannelName && (
              <a
                href={creator.youtubeChannelUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 text-[11px] text-red-600 font-semibold hover:underline mt-1"
              >
                <Youtube className="w-3 h-3" />
                <span className="truncate">{creator.youtubeChannelName}</span>
              </a>
            )}
          </div>
        </div>

        <p className="text-xs text-stone-600 mt-3 line-clamp-2 leading-relaxed">
          {creator.bio}
        </p>

        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-2 bg-stone-50 rounded-xl p-2.5 mt-3 text-center border border-stone-100">
          <div>
            <span className="block text-[10px] text-stone-500 uppercase font-semibold">Followers</span>
            <span className="font-display font-bold text-stone-900 text-xs">
              {creator.followersCount.toLocaleString()}
            </span>
          </div>
          <div>
            <span className="block text-[10px] text-stone-500 uppercase font-semibold">Videos</span>
            <span className="font-display font-bold text-stone-900 text-xs">{creator.totalVideos}</span>
          </div>
          <div>
            <span className="block text-[10px] text-stone-500 uppercase font-semibold">Qualified</span>
            <span className="font-display font-bold text-emerald-700 text-xs">
              {creator.qualifiedViews.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Buttons */}
      <div className="mt-4 pt-3 border-t border-stone-100 grid grid-cols-2 gap-2">
        <Button
          variant={following ? 'outline' : 'secondary'}
          size="sm"
          onClick={(e?: React.MouseEvent) => {
            if (e) e.stopPropagation();
            if (e) handleFollow(e);
          }}
          className={following ? 'text-stone-700' : 'text-amber-800 font-bold'}
        >
          <Heart className={`w-3.5 h-3.5 ${following ? 'fill-rose-500 text-rose-500' : ''}`} />
          <span>{following ? 'Following' : 'Follow'}</span>
        </Button>

        <Button
          variant="primary"
          size="sm"
          onClick={(e?: React.MouseEvent) => {
            if (e) e.stopPropagation();
            onSupport(creator);
          }}
          className="bg-amber-600 hover:bg-amber-700 text-white font-semibold"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Support</span>
        </Button>
      </div>
    </Card>
  );
};
