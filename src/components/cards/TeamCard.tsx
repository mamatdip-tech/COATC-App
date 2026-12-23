import React from 'react';
import { Star, MapPin, Users, CheckCircle, Heart, Calendar } from 'lucide-react';
import { TeamProfile } from '../../types';
import { Card, Button, Badge } from '../common/UIComponents';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import { TEAM_TYPES_CONFIG } from '../../config/categories';
import { isRecordEffectivelyVerified } from '../../services/adminService';

interface TeamCardProps {
  team: TeamProfile;
  onBook: (team: TeamProfile) => void;
  onSelect: (team: TeamProfile) => void;
}

export const TeamCard: React.FC<TeamCardProps> = ({ team, onBook, onSelect }) => {
  const { userProfile } = useAuth();
  const { toggleFollow, isFollowing } = useApp();

  const following = userProfile ? isFollowing(team.id, userProfile.id) : false;

  const handleFollowClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!userProfile) {
      alert('Please sign in to follow this team.');
      return;
    }
    toggleFollow(team.id, 'team', userProfile.id);
  };

  const teamTypeCfg =
    TEAM_TYPES_CONFIG.find((t) => t.id === team.teamType) ||
    TEAM_TYPES_CONFIG.find((t) => t.id === 'cultural') ||
    TEAM_TYPES_CONFIG[0];

  return (
    <Card
      onClick={() => onSelect(team)}
      className="flex flex-col h-full overflow-hidden border border-stone-200/80 shadow-xs cursor-pointer group hover:shadow-md transition-shadow"
    >
      {/* Cover / Photo */}
      <div className="relative h-44 overflow-hidden bg-stone-100">
        <img
          src={team.coverURL || team.photoURL}
          alt={team.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 flex-wrap">
          {/* Distinct Team Type Badge */}
          <span
            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border backdrop-blur-xs ${teamTypeCfg.badgeColor}`}
          >
            {teamTypeCfg.label}
          </span>
          {isRecordEffectivelyVerified(team) && (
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
          title={following ? 'Following' : 'Follow Troupe'}
        >
          <Heart className={`w-4 h-4 ${following ? 'fill-white' : ''}`} />
        </button>

        {/* Bottom District & Price on Cover */}
        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between text-white">
          <div className="flex items-center gap-1 text-xs drop-shadow-sm font-medium">
            <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">
              {team.town ? `${team.town}, ` : ''}
              {team.districtName || team.district || team.location}
            </span>
          </div>
          <div className="text-right">
            <span className="text-[10px] text-stone-200 block">Starting from</span>
            <span className="text-sm font-bold text-amber-300">
              ₹{team.startingPrice.toLocaleString('en-IN')}
            </span>
          </div>
        </div>
      </div>

      {/* Card Content */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <div className="flex items-start gap-2.5">
            <img
              src={team.photoURL}
              alt={team.name}
              className="w-10 h-10 rounded-full object-cover border-2 border-amber-500/30 shrink-0 -mt-6 bg-white shadow-xs"
            />
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm text-stone-900 truncate group-hover:text-amber-700 transition-colors">
                {team.name}
              </h3>
              <p className="text-xs text-stone-500 truncate">{team.tagline}</p>
            </div>
          </div>

          <p className="text-xs text-stone-600 line-clamp-2 mt-2 leading-relaxed">{team.description}</p>

          {/* Troupe Info Row */}
          <div className="flex items-center gap-3 text-xs text-stone-500 mt-2.5">
            <span className="flex items-center gap-1 font-semibold text-stone-800">
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>{team.rating}</span>
              <span className="text-stone-400 font-normal">({team.reviewCount})</span>
            </span>
            <span>•</span>
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-stone-400" />
              <span>{team.membersCount} artists</span>
            </span>
          </div>

          {/* Categories */}
          <div className="flex flex-wrap gap-1 mt-2.5">
            {team.categories.slice(0, 3).map((cat) => (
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
            <span className="font-bold text-stone-900">{team.followersCount.toLocaleString('en-IN')}</span>{' '}
            followers
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={(e) => {
              if (e) e.stopPropagation();
              onBook(team);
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

export default TeamCard;
