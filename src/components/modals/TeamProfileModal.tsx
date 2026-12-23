import React, { useState } from 'react';
import {
  Star,
  MapPin,
  Users,
  CheckCircle,
  Heart,
  Share2,
  Calendar,
  Sparkles,
  Phone,
  Video,
  Award,
  Music,
} from 'lucide-react';
import { TeamProfile } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { TEAM_TYPES_CONFIG } from '../../config/categories';
import { isRecordEffectivelyVerified } from '../../services/adminService';

interface TeamProfileModalProps {
  team: TeamProfile | null;
  isOpen: boolean;
  onClose: () => void;
  onBook: (team: TeamProfile) => void;
}

export const TeamProfileModal: React.FC<TeamProfileModalProps> = ({
  team,
  isOpen,
  onClose,
  onBook,
}) => {
  const { userProfile } = useAuth();
  const { toggleFollow, isFollowing, reviews, events } = useApp();
  const [activeTab, setActiveTab] = useState<'overview' | 'members' | 'gallery' | 'reviews'>('overview');

  if (!team) return null;

  const following = userProfile ? isFollowing(team.id, userProfile.id) : false;

  const teamTypeCfg =
    TEAM_TYPES_CONFIG.find((t) => t.id === team.teamType) ||
    TEAM_TYPES_CONFIG.find((t) => t.id === 'cultural') ||
    TEAM_TYPES_CONFIG[0];

  const teamReviews = reviews.filter((r) => r.targetId === team.id || r.teamId === team.id);
  const teamEvents = events.filter((e) => e.teamOrArtistId === team.id || e.kirtanTeamId === team.id);

  const handleFollowClick = () => {
    if (!userProfile) {
      alert('Please sign in to follow this troupe.');
      return;
    }
    toggleFollow(team.id, 'team', userProfile.id);
  };

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${team.name} on COATC`,
        text: `Discover ${team.name} (${teamTypeCfg.label}) from ${team.districtName || team.location} on COATC.`,
        url: window.location.href,
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      alert('Troupe profile link copied to clipboard!');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={team.name} maxWidth="xl">
      <div className="space-y-4 -mt-2">
        {/* Cover & Avatar Header */}
        <div className="relative h-48 sm:h-56 -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 rounded-t-2xl overflow-hidden bg-stone-900">
          <img
            src={team.coverURL || team.photoURL}
            alt={team.name}
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-black/30 to-transparent" />

          {/* Top Actions */}
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <button
              onClick={handleShare}
              className="p-2 rounded-full bg-black/40 hover:bg-black/60 text-white backdrop-blur-xs transition-colors"
              title="Share Troupe"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleFollowClick}
              className={`p-2 rounded-full backdrop-blur-xs transition-colors ${
                following ? 'bg-rose-500 text-white' : 'bg-black/40 hover:bg-black/60 text-white'
              }`}
              title={following ? 'Following' : 'Follow Troupe'}
            >
              <Heart className={`w-4 h-4 ${following ? 'fill-white' : ''}`} />
            </button>
          </div>

          {/* Bottom Title on Cover */}
          <div className="absolute bottom-4 left-4 right-4 flex items-end gap-3.5">
            <img
              src={team.photoURL}
              alt={team.name}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border-2 border-white shadow-md shrink-0 bg-white"
            />
            <div className="flex-1 min-w-0 text-white">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Clearly display team type: Kirtan Team, Danda, Krushnaguru, etc. */}
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border backdrop-blur-xs ${teamTypeCfg.badgeColor}`}
                >
                  {teamTypeCfg.label}
                </span>
                {isRecordEffectivelyVerified(team) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-600 text-white flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" /> Verified
                  </span>
                )}
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold truncate text-white mt-1">
                {team.name}
              </h2>
              <div className="flex items-center gap-1.5 text-xs text-stone-200 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>
                  {team.town ? `${team.town}, ` : ''}
                  {team.districtName || team.district || team.location}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Stats Bar */}
        <div className="grid grid-cols-4 gap-2 p-3 bg-stone-50 rounded-2xl border border-stone-200/80 text-center">
          <div>
            <span className="text-[10px] text-stone-500 block">Rating</span>
            <span className="font-extrabold text-xs sm:text-sm text-stone-900 flex items-center justify-center gap-1">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{team.rating}</span>
            </span>
          </div>
          <div>
            <span className="text-[10px] text-stone-500 block">Reviews</span>
            <span className="font-extrabold text-xs sm:text-sm text-stone-900">
              {team.reviewCount}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-stone-500 block">Followers</span>
            <span className="font-extrabold text-xs sm:text-sm text-stone-900">
              {team.followersCount.toLocaleString('en-IN')}
            </span>
          </div>
          <div>
            <span className="text-[10px] text-stone-500 block">Starting From</span>
            <span className="font-extrabold text-xs sm:text-sm text-amber-700">
              ₹{team.startingPrice.toLocaleString('en-IN')}
            </span>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-stone-200 text-xs font-semibold">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'members', label: `Artists (${team.membersCount})` },
            { id: 'gallery', label: 'Gallery' },
            { id: 'reviews', label: `Reviews (${teamReviews.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as any)}
              className={`py-2 px-3.5 border-b-2 font-bold transition-colors ${
                activeTab === t.id
                  ? 'border-amber-600 text-amber-700'
                  : 'border-transparent text-stone-500 hover:text-stone-800'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <div className="space-y-4 pt-1">
            <div>
              <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-1">
                About the Troupe
              </h4>
              <p className="text-xs sm:text-sm text-stone-600 leading-relaxed whitespace-pre-line">
                {team.description}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2">
                Specialized Categories & Traditions
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {team.categories.map((cat) => (
                  <span
                    key={cat}
                    className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/80 text-xs font-medium"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            {teamEvents.length > 0 && (
              <div>
                <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2">
                  Upcoming Stage Events
                </h4>
                <div className="space-y-2">
                  {teamEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-bold text-stone-900 block">{ev.title}</span>
                        <span className="text-stone-500">
                          {ev.eventDate} • {ev.venue}, {ev.districtName || ev.district}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 font-bold text-[10px]">
                        {ev.status.toUpperCase()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'members' && (
          <div className="space-y-3 pt-1">
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80">
              <span className="text-xs font-bold text-amber-900 block">Lead Artist / Gayaka</span>
              <p className="text-xs text-amber-800 mt-0.5 font-semibold">
                {team.leadSinger} {team.leadRole ? `(${team.leadRole})` : ''}
              </p>
            </div>

            {team.membersList && team.membersList.length > 0 ? (
              <div className="space-y-1.5">
                <span className="text-xs font-bold text-stone-900 uppercase tracking-wider block">
                  Musicians & Performers List
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {team.membersList.map((m, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl border border-stone-200 text-xs flex items-center gap-2"
                    >
                      <Users className="w-3.5 h-3.5 text-stone-400" />
                      <span className="font-medium text-stone-800">{m}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-stone-500 italic">
                Active group of {team.membersCount} performing artists and instrumentalists.
              </p>
            )}
          </div>
        )}

        {activeTab === 'gallery' && (
          <div className="pt-1">
            {team.gallery && team.gallery.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {team.gallery.map((img, idx) => (
                  <img
                    key={idx}
                    src={img}
                    alt={`Troupe ${idx + 1}`}
                    className="w-full h-24 sm:h-28 object-cover rounded-xl border border-stone-200 shadow-xs"
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-500 italic py-6 text-center">
                No gallery photos added yet.
              </p>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-3 pt-1">
            {teamReviews.length > 0 ? (
              <div className="space-y-2.5">
                {teamReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-3 bg-stone-50 rounded-xl border border-stone-200 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-stone-900">{rev.reviewerName || rev.userName}</span>
                      <div className="flex items-center gap-0.5 text-amber-500">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="w-3 h-3 fill-amber-500" />
                        ))}
                      </div>
                    </div>
                    <p className="text-stone-600 leading-relaxed">{rev.comment}</p>
                    {rev.eventType && (
                      <span className="text-[10px] text-stone-400 block">Occasion: {rev.eventType}</span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-6 text-center text-xs text-stone-500">
                No reviews yet for this troupe.
              </div>
            )}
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
            <span>{following ? 'Following Troupe' : 'Follow Troupe'}</span>
          </Button>

          <Button
            variant="primary"
            onClick={() => {
              onClose();
              onBook(team);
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

export default TeamProfileModal;
