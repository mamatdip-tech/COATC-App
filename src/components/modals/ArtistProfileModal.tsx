import React from 'react';
import {
  Music,
  MapPin,
  CheckCircle,
  Heart,
  Share2,
  Calendar,
  Sparkles,
  Phone,
  Video,
  Award,
} from 'lucide-react';
import { ArtistProfile } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { isRecordEffectivelyVerified } from '../../services/adminService';

interface ArtistProfileModalProps {
  artist: ArtistProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onBook: (artist: ArtistProfile) => void;
}

export const ArtistProfileModal: React.FC<ArtistProfileModalProps> = ({
  artist,
  isOpen,
  onClose,
  onBook,
}) => {
  const { userProfile } = useAuth();
  const { toggleFollow, isFollowing } = useApp();

  if (!artist) return null;

  const following = userProfile ? isFollowing(artist.id, userProfile.id) : false;

  const handleFollowClick = () => {
    if (!userProfile) {
      alert('Please sign in to follow this artist.');
      return;
    }
    toggleFollow(artist.id, 'artist', userProfile.id);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${artist.name} on COATC`,
        text: `Discover ${artist.name}, classical artist from ${artist.districtName} on COATC.`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Artist link copied to clipboard!');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={artist.name} maxWidth="xl">
      <div className="space-y-5 -mt-2">
        {/* Cover & Avatar Header */}
        <div className="relative h-48 sm:h-56 -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 rounded-t-2xl overflow-hidden bg-stone-900">
          <img
            src={artist.coverURL || artist.photoURL}
            alt={artist.name}
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/80 via-black/30 to-transparent" />

          {/* Top Actions */}
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <button
              onClick={handleShare}
              className="p-2 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-xs transition-colors"
              title="Share Artist"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleFollowClick}
              className={`p-2 rounded-full backdrop-blur-xs transition-colors ${
                following ? 'bg-rose-500 text-white' : 'bg-black/40 hover:bg-black/60 text-white'
              }`}
              title={following ? 'Following' : 'Follow Artist'}
            >
              <Heart className={`w-4 h-4 ${following ? 'fill-white' : ''}`} />
            </button>
          </div>

          {/* Bottom Title on Cover */}
          <div className="absolute bottom-4 left-4 right-4 flex items-end gap-3.5">
            <img
              src={artist.photoURL}
              alt={artist.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-md shrink-0 bg-white"
            />
            <div className="flex-1 min-w-0 text-white">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-600 text-white">
                  Individual Artist
                </span>
                {isRecordEffectivelyVerified(artist) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-600 text-white flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold truncate text-white mt-1">
                {artist.name}
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-stone-200 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  {artist.town ? `${artist.town}, ` : ''}
                  {artist.districtName}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats Bar */}
        <div className="grid grid-cols-3 gap-2 p-3 bg-stone-50 rounded-2xl border border-stone-200/80 text-center">
          <div>
            <span className="text-[11px] text-stone-500 block">Starting Fee</span>
            <span className="font-extrabold text-sm sm:text-base text-amber-700">
              ₹{artist.startingPrice.toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-stone-500 block">Followers</span>
            <span className="font-extrabold text-sm sm:text-base text-stone-900">
              {artist.followersCount.toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <span className="text-[11px] text-stone-500 block">Status</span>
            <span className="font-extrabold text-xs sm:text-sm text-emerald-600 flex items-center justify-center gap-1 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Available
            </span>
          </div>
        </div>

        {/* About / Bio */}
        <div>
          <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-1.5">
            About the Artist
          </h4>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed whitespace-pre-line">
            {artist.bio}
          </p>
        </div>

        {/* Skills & Categories */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <div>
            <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>Skills & Instruments</span>
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {artist.skills.map((skill) => (
                <span
                  key={skill}
                  className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/70 text-xs font-medium"
                >
                  {skill}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-amber-600" />
              <span>Categories</span>
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {artist.categories.map((cat) => (
                <span
                  key={cat}
                  className="px-2.5 py-1 rounded-xl bg-stone-100 text-stone-700 text-xs font-medium"
                >
                  {cat}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Experience */}
        {artist.experience && (
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/80 flex items-start gap-2.5">
            <Award className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <span className="text-xs font-bold text-stone-900 block">Performance Experience</span>
              <p className="text-xs text-stone-600 mt-0.5">{artist.experience}</p>
            </div>
          </div>
        )}

        {/* Gallery */}
        {artist.gallery && artist.gallery.length > 0 && (
          <div>
            <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2">
              Performance Gallery
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {artist.gallery.map((img, idx) => (
                <img
                  key={idx}
                  src={img}
                  alt={`Performance ${idx + 1}`}
                  className="w-full h-24 object-cover rounded-xl border border-stone-200 shadow-xs"
                />
              ))}
            </div>
          </div>
        )}

        {/* CTA Actions */}
        <div className="pt-4 border-t border-stone-200 flex flex-col sm:flex-row items-center gap-3">
          <Button
            variant="outline"
            onClick={handleFollowClick}
            className="w-full sm:w-auto flex-1 flex items-center justify-center gap-1.5"
          >
            <Heart className={`w-4 h-4 ${following ? 'text-rose-500 fill-rose-500' : ''}`} />
            <span>{following ? 'Following Artist' : 'Follow Artist'}</span>
          </Button>

          <Button
            variant="primary"
            onClick={() => {
              onClose();
              onBook(artist);
            }}
            className="w-full sm:w-auto flex-1 py-2.5 shadow-md flex items-center justify-center gap-2"
          >
            <Calendar className="w-4 h-4" />
            <span>Book / Send Enquiry</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default ArtistProfileModal;
