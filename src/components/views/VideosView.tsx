import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { VideoCard } from '../cards/VideoCard';
import { VideoContent, VideoSourceType } from '../../types';
import { Search, Plus, Youtube, ShieldCheck, Sparkles, Filter } from 'lucide-react';
import { Button, Badge } from '../common/UIComponents';
import { Modal } from '../common/Modal';
import { useAuth } from '../../context/AuthContext';

interface VideosViewProps {
  onPlayVideo: (video: VideoContent) => void;
}

export const VideosView: React.FC<VideosViewProps> = ({ onPlayVideo }) => {
  const { videos, addVideo, categories } = useApp();
  const { userProfile } = useAuth();

  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'youtube' | 'original'>('all');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);

  // New video form state
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [sourceType, setSourceType] = useState<VideoSourceType>('youtube');
  const [videoUrl, setVideoUrl] = useState('');
  const [youtubeId, setYoutubeId] = useState('');
  const [newCategory, setNewCategory] = useState('Harinam Sankirtan');
  const [duration, setDuration] = useState(300);

  const filteredVideos = videos.filter((v) => {
    const matchSearch =
      v.title.toLowerCase().includes(search.toLowerCase()) ||
      v.creatorName.toLowerCase().includes(search.toLowerCase());
    const matchSource =
      sourceFilter === 'all' || v.sourceType === sourceFilter;
    return matchSearch && matchSource;
  });

  const handleUploadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle) return;

    let parsedYoutubeId = youtubeId;
    if (sourceType === 'youtube' && videoUrl.includes('youtube.com/watch?v=')) {
      parsedYoutubeId = videoUrl.split('watch?v=')[1]?.split('&')[0] || 'FjHGZj2IjBk';
    } else if (sourceType === 'youtube' && videoUrl.includes('youtu.be/')) {
      parsedYoutubeId = videoUrl.split('youtu.be/')[1]?.split('?')[0] || 'FjHGZj2IjBk';
    }

    addVideo({
      creatorId: userProfile?.id || 'creator-1',
      creatorName: userProfile?.displayName || 'Dibyashree Mohapatra',
      creatorPhotoURL: userProfile?.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      title: newTitle,
      description: newDesc || 'Sacred Odia devotional recording.',
      sourceType,
      videoUrl: videoUrl || 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
      youtubeVideoId: parsedYoutubeId,
      thumbnailUrl:
        sourceType === 'youtube' && parsedYoutubeId
          ? `https://img.youtube.com/vi/${parsedYoutubeId}/hqdefault.jpg`
          : 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
      category: newCategory,
      durationSeconds: Number(duration) || 300,
      isMonetizable: sourceType === 'original', // strictly original uploads participate in monetization pool
    });

    setIsUploadModalOpen(false);
    alert('Video published to COATC feed!');
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-stone-900 tracking-tight">
            Kirtan & Devotional Media
          </h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Stream official YouTube broadcasts & direct original Odia creator uploads.
          </p>
        </div>

        <Button
          variant="primary"
          onClick={() => setIsUploadModalOpen(true)}
          className="self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 mr-1" />
          <span>Publish Video</span>
        </Button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-stone-200/80 shadow-xs">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search devotional songs, artistes, or Jananas..."
            className="w-full pl-10 pr-4 py-2 text-sm border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
          />
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto">
          <button
            onClick={() => setSourceFilter('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              sourceFilter === 'all'
                ? 'bg-amber-600 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            All Media
          </button>
          <button
            onClick={() => setSourceFilter('original')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors ${
              sourceFilter === 'original'
                ? 'bg-emerald-700 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Original Uploads</span>
          </button>
          <button
            onClick={() => setSourceFilter('youtube')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition-colors ${
              sourceFilter === 'youtube'
                ? 'bg-red-600 text-white shadow-2xs'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Youtube className="w-3.5 h-3.5" />
            <span>YouTube Embeds</span>
          </button>
        </div>
      </div>

      {/* Videos Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredVideos.map((video) => (
          <VideoCard key={video.id} video={video} onPlay={onPlayVideo} />
        ))}
      </div>

      {/* Publish Video Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Publish Kirtan Video"
        maxWidth="lg"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-4">
          {/* Source Type Selector */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1.5">
              Select Video Source Type
            </label>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label
                className={`p-3 rounded-xl border cursor-pointer flex flex-col justify-between transition-all ${
                  sourceType === 'youtube'
                    ? 'border-red-500 bg-red-50/50 ring-1 ring-red-500'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-red-600 font-bold">
                    <Youtube className="w-4 h-4" />
                    <span>TYPE 1: YouTube</span>
                  </div>
                  <input
                    type="radio"
                    name="stype"
                    checked={sourceType === 'youtube'}
                    onChange={() => setSourceType('youtube')}
                  />
                </div>
                <span className="text-[11px] text-stone-500 mt-2">
                  Official player embed. Non-monetized under COATC pool.
                </span>
              </label>

              <label
                className={`p-3 rounded-xl border cursor-pointer flex flex-col justify-between transition-all ${
                  sourceType === 'original'
                    ? 'border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600'
                    : 'border-stone-200 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-emerald-700 font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>TYPE 2: Original Upload</span>
                  </div>
                  <input
                    type="radio"
                    name="stype"
                    checked={sourceType === 'original'}
                    onChange={() => setSourceType('original')}
                  />
                </div>
                <span className="text-[11px] text-stone-500 mt-2">
                  Direct upload. Eligible for Creator Rewards Pool participation!
                </span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Video Title
            </label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Mahaprabhu Jagannath Sandhya Arati Kirtan"
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              {sourceType === 'youtube'
                ? 'YouTube Watch URL or Video ID'
                : 'Direct Media URL / Storage File'}
            </label>
            <input
              type="text"
              required
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder={
                sourceType === 'youtube'
                  ? 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
                  : 'https://cdn.coatc.org/media/sample.mp4'
              }
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Category
              </label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none bg-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Duration (Seconds)
              </label>
              <input
                type="number"
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Description & Lyric Credits
            </label>
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="State songwriter, classical Odia raga, or recording venue details..."
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => setIsUploadModalOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Publish Video
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
