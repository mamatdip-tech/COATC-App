import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { CreatorCard } from '../cards/CreatorCard';
import { CreatorProfile } from '../../types';
import { Search, Plus, Youtube, Sparkles, Award } from 'lucide-react';
import { Button } from '../common/UIComponents';
import { Modal } from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { ODISHA_LOCATIONS } from '../../data/mockData';

interface CreatorsViewProps {
  onSelectCreator: (creator: CreatorProfile) => void;
  onSupportCreator: (creator: CreatorProfile) => void;
}

export const CreatorsView: React.FC<CreatorsViewProps> = ({
  onSelectCreator,
  onSupportCreator,
}) => {
  const { creators, createCreatorProfile } = useApp();
  const { userProfile } = useAuth();

  const [search, setSearch] = useState('');
  const [isJoinModalOpen, setIsJoinModalOpen] = useState(false);

  // New creator state
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [location, setLocation] = useState('Bhubaneswar');
  const [ytChannel, setYtChannel] = useState('');
  const [ytUrl, setYtUrl] = useState('');

  const filteredCreators = creators.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.bio.toLowerCase().includes(search.toLowerCase())
  );

  const handleJoinCreatorSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name) return;

    createCreatorProfile({
      userId: userProfile?.id || `user-cr-${Date.now()}`,
      name,
      photoURL: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
      bio: bio || 'Odia Bhajan singer & devotional content producer.',
      districtId: 'khordha',
      districtName: 'Khordha',
      town: location || 'Bhubaneswar',
      location: location || 'Bhubaneswar',
      isVerified: false,
      youtubeChannelName: ytChannel,
      youtubeChannelUrl: ytUrl,
    });

    setIsJoinModalOpen(false);
    alert('Creator profile registered! You can now publish original recordings to participate in the Creator Rewards Pool.');
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-stone-900 tracking-tight">
            Odia Kirtan Creators & YouTubers
          </h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Follow vocalists, percussionists & sacred content producers across Odisha.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => setIsJoinModalOpen(true)}
          className="self-start sm:self-auto"
        >
          <Sparkles className="w-4 h-4 mr-1" />
          <span>Join as Creator</span>
        </Button>
      </div>

      {/* Search */}
      <div className="bg-white p-3.5 rounded-2xl border border-stone-200/80 shadow-xs flex items-center">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search creator by singer name, channel, or bio..."
            className="w-full pl-10 pr-4 py-2 text-sm border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {filteredCreators.map((creator) => (
          <CreatorCard
            key={creator.id}
            creator={creator}
            onSelect={onSelectCreator}
            onSupport={onSupportCreator}
          />
        ))}
      </div>

      {/* Join as Creator Modal */}
      <Modal
        isOpen={isJoinModalOpen}
        onClose={() => setIsJoinModalOpen(false)}
        title="Join COATC Creator Program"
        maxWidth="md"
      >
        <form onSubmit={handleJoinCreatorSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Creator / Singer Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Soumya Ranjan Das"
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Base Location in Odisha
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none bg-white"
            >
              {ODISHA_LOCATIONS.filter((l) => l !== 'All Odisha').map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                YouTube Channel Name (Optional)
              </label>
              <input
                type="text"
                value={ytChannel}
                onChange={(e) => setYtChannel(e.target.value)}
                placeholder="e.g. Odia Bhakti Taranga"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                YouTube Link (Optional)
              </label>
              <input
                type="url"
                value={ytUrl}
                onChange={(e) => setYtUrl(e.target.value)}
                placeholder="https://youtube.com/@channel"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Bio & Devotional Background
            </label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Describe your musical lineage, gharana, or devotional focus..."
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
            />
          </div>

          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 text-[11px] text-amber-900 leading-tight">
            * Note: YouTube-linked media can be embedded freely. To earn from the Creator Rewards Pool, you will be invited to upload original master recordings directly to COATC.
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => setIsJoinModalOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Register as Creator
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
