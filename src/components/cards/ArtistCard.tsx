import React from 'react';
import { Music, MapPin, CheckCircle, Heart, Calendar } from 'lucide-react';
import { ArtistProfile } from '../../types';
import { Card, Button, Badge } from '../common/UIComponents';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { isRecordEffectivelyVerified } from '../../services/adminService';

interface ArtistCardProps {
  artist: ArtistProfile;
  onBook: (artist: ArtistProfile) => void;
  onSelect: (artist: ArtistProfile) => void;
}

export const ArtistCard: React.FC<ArtistCardProps> = ({ artist, onBook, onSelect }) => {
  const { userProfile } = useAuth();
  const { toggleFollow, isFollowing } = useApp();

  const following = userProfile ? isFollowing(artist.id, userProfile.id) : false;

  const handleFollowClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userProfile) {
      alert('Please sign in to follow this artist.');
      return;
    }
    toggleFollow(artist.id, 'artist', userProfile.id);
  };

  return (
    <Card
      onClick={() => onSelect(artist)}
      className="flex flex-col h-full overflow-hidden border border-stone-200/80 shadow-xs cursor-pointer group hover:shadow-md transition-shadow"
    >
      {/* Cover / Photo */}
      <div className="relative h-44 overflow-hidden bg-stone-100">
        <img
          src={artist.coverURL || artist.photoURL}
          alt={artist.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-600/90 text-white backdrop-blur-xs flex items-center gap-1">
            <Music className="w-3 h-3" />
            <span>Artist</span>
          </span>
          {isRecordEffectivelyVerified(artist) && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600/90 text-white backdrop-blur-xs flex items-center gap-1">
              <CheckCircle className="w-3 h-3" />
              <span>Verified</span>
            </span>
          )}
        </div>

        {/* Follow Heart Button */}
        <button
          onClick={handleFollowClick}
          className={`absolute top-2.5 right-2.5 p-2 rounded-full backdrop-blur-xs transition-colors ${
            following
              ? 'bg-rose-500 text-white'
              : 'bg-black/30 hover:bg-black/50 text-white'
          }`}
          title={following ? 'Following' : 'Follow Artist'}
        >
          <Heart className={`w-4 h-4 ${following ? 'fill-white' : ''}`} />
        </button>

        {/* Bottom Location & Price Badge inside Cover */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between text-white">
          <div className="flex items-center gap-1 text-xs drop-shadow-sm font-medium">
            <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">
              {artist.town ? `${artist.town}, ` : ''}
              {artist.districtName}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-stone-200 block">Starting from</span>
            <span className="text-sm font-bold text-amber-300">
              ₹{artist.startingPrice.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* Card Content */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex items-start gap-2.5">
            <img
              src={artist.photoURL}
              alt={artist.name}
              className="w-10 h-10 rounded-full object-cover border-2 border-amber-500/30 shrink-0 -mt-6 bg-white shadow-xs"
            />
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm text-stone-900 truncate group-hover:text-amber-700 transition-colors">
                {artist.name}
              </h3>
              <p className="text-xs text-stone-500 line-clamp-1">{artist.experience}</p>
            </div>
          </div>

          <p className="text-xs text-stone-600 line-clamp-2 mt-2 leading-relaxed">{artist.bio}</p>

          {/* Categories */}
          <div className="flex flex-wrap gap-1 mt-2.5">
            {artist.categories.slice(0, 3).map((cat) => (
              <span
                key={cat}
                className="text-[10px] px-2 py-0.5 rounded-md bg-stone-100 text-stone-600 font-medium"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>

        {/* Footer Meta & Actions */}
        <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
          <div className="text-xs text-stone-500">
            <span className="font-bold text-stone-900">{artist.followersCount.toLocaleString('en-IN')}</span>{' '}
            followers
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={(e) => {
              if (e) e.stopPropagation();
              onBook(artist);
            }}
            className="flex items-center gap-1.5 py-1 px-3 text-xs"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Book / Enquire</span>
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default ArtistCard;
