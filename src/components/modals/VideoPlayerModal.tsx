import React, { useEffect, useState, useRef } from 'react';
import { Youtube, ShieldCheck, Heart, Bookmark, Share2, Sparkles, Clock, Eye, AlertTriangle } from 'lucide-react';
import { VideoContent } from '../../types';
import { Modal } from '../common/Modal';
import { Button, Badge } from '../common/UIComponents';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

interface VideoPlayerModalProps {
  video: VideoContent | null;
  isOpen: boolean;
  onClose: () => void;
}

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({ video, isOpen, onClose }) => {
  const { recordVideoWatch, toggleLike, isLiked, toggleSave, isSaved, monetizationConfig } = useApp();
  const { userProfile } = useAuth();

  const [watchSeconds, setWatchSeconds] = useState(0);
  const [hasQualified, setHasQualified] = useState(false);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    if (isOpen && video) {
      setWatchSeconds(0);
      setHasQualified(false);

      timerRef.current = setInterval(() => {
        setWatchSeconds((prev) => {
          const next = prev + 1;
          if (next >= monetizationConfig.minQualifiedWatchSeconds && !hasQualified) {
            setHasQualified(true);
          }
          return next;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, video]);

  if (!video) return null;

  const handleClose = () => {
    // Record watch metrics into state when viewer closes or finishes
    if (watchSeconds > 2) {
      recordVideoWatch(video.id, watchSeconds, userProfile?.id);
    }
    if (timerRef.current) clearInterval(timerRef.current);
    onClose();
  };

  const liked = userProfile ? isLiked(video.id, userProfile.id) : false;
  const saved = userProfile ? isSaved(video.id, userProfile.id) : false;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={video.title} maxWidth="xl">
      <div className="space-y-4">
        {/* Video Player Display */}
        <div className="relative aspect-video w-full bg-black rounded-xl overflow-hidden shadow-inner">
          {video.sourceType === 'youtube' && video.youtubeVideoId ? (
            <iframe
              src={`https://www.youtube.com/embed/${video.youtubeVideoId}?autoplay=1&rel=0`}
              title={video.title}
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <video
              src={video.videoUrl}
              poster={video.thumbnailUrl}
              controls
              autoPlay
              className="w-full h-full object-contain"
            />
          )}
        </div>

        {/* Real-time Qualified View & Anti-Fraud Tracker Bar */}
        <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>
              Session Watch Time:{' '}
              <strong className="text-stone-900 font-mono">{watchSeconds}s</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {hasQualified ? (
              <span className="bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Qualified View Triggered ({monetizationConfig.minQualifiedWatchSeconds}s threshold passed)
              </span>
            ) : (
              <span className="text-stone-500 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Watching towards Qualified View ({watchSeconds}/{monetizationConfig.minQualifiedWatchSeconds}s)
              </span>
            )}
          </div>
        </div>

        {/* Video Source Transparency Disclaimer */}
        {video.sourceType === 'youtube' ? (
          <div className="p-2.5 bg-blue-50 border border-blue-200 text-blue-900 text-xs rounded-xl flex items-start gap-2">
            <Youtube className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">YouTube Embedded Video:</strong> Broadcasted via official player embed. COATC respects YouTube guidelines; in-app views on embedded YouTube content do not generate COATC Creator Rewards.
            </div>
          </div>
        ) : (
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs rounded-xl flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <strong className="font-semibold">Direct Original Upload:</strong> Uploaded directly to COATC by {video.creatorName}. Eligible for COATC Creator Rewards Pool allocation based on qualified viewer engagement.
            </div>
          </div>
        )}

        {/* Creator Info & Action Row */}
        <div className="flex items-center justify-between pt-2 border-t border-stone-100 flex-wrap gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src={video.creatorPhotoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=100&q=80'}
              alt={video.creatorName}
              className="w-10 h-10 rounded-full object-cover border border-amber-300"
            />
            <div>
              <h5 className="font-bold text-sm text-stone-900">{video.creatorName}</h5>
              <p className="text-[11px] text-stone-500">{video.category}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant={liked ? 'primary' : 'outline'}
              size="sm"
              onClick={() => userProfile && toggleLike(video.id, userProfile.id)}
            >
              <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-white' : ''}`} />
              <span>{video.likesCount + (liked ? 1 : 0)} Likes</span>
            </Button>

            <Button
              variant={saved ? 'secondary' : 'outline'}
              size="sm"
              onClick={() => userProfile && toggleSave(video.id, userProfile.id)}
            >
              <Bookmark className={`w-3.5 h-3.5 ${saved ? 'fill-current' : ''}`} />
              <span>Save</span>
            </Button>
          </div>
        </div>

        {/* Video Description */}
        <p className="text-xs text-stone-600 leading-relaxed bg-stone-50 p-3 rounded-xl border border-stone-100">
          {video.description}
        </p>
      </div>
    </Modal>
  );
};
