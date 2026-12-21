import React, { useState } from 'react';
import { Flag, CheckCircle2, AlertCircle } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { ReportRecord, VideoContent } from '../../types';
import { submitVideoReport } from '../../services/videoService';
import { getFriendlyFirestoreError } from '../../services/firebase';
import { useAuth } from '../../context/AuthContext';

interface ReportVideoModalProps {
  video: VideoContent | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenAuth?: (mode?: 'signin' | 'signup') => void;
}

const REASONS: { value: ReportRecord['reason']; label: string }[] = [
  { value: 'copyright', label: 'Copyright / Unauthorized re-upload' },
  { value: 'inappropriate', label: 'Inappropriate or offensive content' },
  { value: 'spam', label: 'Spam or misleading video' },
  { value: 'fraud', label: 'Fraud / fake identity' },
  { value: 'other', label: 'Other issue' },
];

export const ReportVideoModal: React.FC<ReportVideoModalProps> = ({
  video,
  isOpen,
  onClose,
  onOpenAuth,
}) => {
  const { currentUser, userProfile } = useAuth();
  const [reason, setReason] = useState<ReportRecord['reason']>('copyright');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!video) return null;

  const handleClose = () => {
    setReason('copyright');
    setDetails('');
    setSuccess(false);
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      handleClose();
      onOpenAuth?.('signin');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await submitVideoReport({
        reporterId: currentUser.uid,
        reporterEmail: currentUser.email || userProfile?.email,
        videoId: video.id,
        reason,
        details: details.trim() || `Reported video: ${video.title}`,
      });
      setSuccess(true);
    } catch (err: unknown) {
      setError(getFriendlyFirestoreError(err, 'Could not submit report. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Report Video" maxWidth="md">
      {success ? (
        <div className="py-6 text-center space-y-3">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
          <h4 className="font-bold text-sm text-stone-900">Report Submitted</h4>
          <p className="text-xs text-stone-500 max-w-xs mx-auto">
            Thank you for helping keep COATC safe. An administrator will review this video in the moderation queue.
          </p>
          <Button variant="primary" size="sm" onClick={handleClose}>
            Done
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs">
            <span className="text-stone-400 block text-[10px] font-bold uppercase">Video</span>
            <span className="font-semibold text-stone-900 line-clamp-1">{video.title}</span>
          </div>

          {!currentUser && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-center justify-between gap-2">
              <span>Please sign in to submit a report.</span>
              {onOpenAuth && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    handleClose();
                    onOpenAuth('signin');
                  }}
                >
                  Sign In
                </Button>
              )}
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Reason for reporting
            </label>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportRecord['reason'])}
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-amber-500/20"
            >
              {REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-stone-700">Details (Optional)</label>
              <span className="text-[10px] text-stone-400">{details.length}/500</span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Explain why this video should be reviewed..."
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button type="button" variant="outline" size="sm" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={submitting || !currentUser}
              className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default ReportVideoModal;
