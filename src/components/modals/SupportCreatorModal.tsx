import React, { useState } from 'react';
import { Sparkles, Heart, CheckCircle2, ShieldCheck, IndianRupee } from 'lucide-react';
import { CreatorProfile } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';

interface SupportCreatorModalProps {
  creator: CreatorProfile | null;
  isOpen: boolean;
  onClose: () => void;
}

export const SupportCreatorModal: React.FC<SupportCreatorModalProps> = ({
  creator,
  isOpen,
  onClose,
}) => {
  const { supportCreator } = useApp();
  const { userProfile } = useAuth();

  const amounts = [11, 21, 51, 101];
  const [selectedAmount, setSelectedAmount] = useState<number>(51);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [message, setMessage] = useState<string>('Jay Jagannath! Keep producing wonderful Odia Kirtan content.');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  if (!creator) return null;

  const currentAmount = customAmount ? Number(customAmount) : selectedAmount;

  const handleSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentAmount || currentAmount < 11) {
      alert('Minimum voluntary support is ₹11.');
      return;
    }

    setIsSubmitting(true);
    try {
      await supportCreator(
        creator.id,
        creator.name,
        userProfile?.id || `fan-${Date.now()}`,
        userProfile?.displayName || 'Devoted Bhakta',
        currentAmount,
        message
      );
      setIsSuccess(true);
    } catch {
      alert('Error recording support. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setIsSuccess(false);
    setCustomAmount('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={`Support ${creator.name}`}
      maxWidth="md"
    >
      {isSuccess ? (
        <div className="py-6 text-center space-y-3">
          <div className="w-16 h-16 bg-amber-100 text-amber-700 rounded-full flex items-center justify-center mx-auto">
            <Heart className="w-9 h-9 fill-current" />
          </div>
          <h3 className="font-display font-bold text-xl text-stone-900">
            Devotional Support Recorded!
          </h3>
          <p className="text-xs text-stone-600 max-w-sm mx-auto leading-relaxed">
            You pledged <strong>₹{currentAmount}</strong> to support{' '}
            <strong>{creator.name}</strong>. (In this MVP preview, transactions simulate the real UPI flow without charging your bank account).
          </p>
          <div className="pt-3">
            <Button variant="primary" onClick={handleClose}>
              Return to Feed
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSupport} className="space-y-4">
          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 flex items-center gap-3">
            <img
              src={creator.photoURL}
              alt={creator.name}
              className="w-12 h-12 rounded-xl object-cover"
            />
            <div>
              <h4 className="font-bold text-sm text-stone-900">{creator.name}</h4>
              <p className="text-xs text-stone-600">
                Direct voluntary creator encouragement for Odia devotional arts.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-2">
              Choose Support Amount (Auspicious Odia Dakshina)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {amounts.map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => {
                    setSelectedAmount(amt);
                    setCustomAmount('');
                  }}
                  className={`py-2 px-3 rounded-xl border font-bold text-sm transition-all ${
                    !customAmount && selectedAmount === amt
                      ? 'border-amber-600 bg-amber-600 text-white shadow-xs'
                      : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                  }`}
                >
                  ₹{amt}
                </button>
              ))}
            </div>

            <div className="mt-2.5">
              <input
                type="number"
                min="11"
                placeholder="Or enter custom amount (₹)..."
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Encouraging Blessing / Message (Optional)
            </label>
            <textarea
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/80 text-[11px] text-stone-500 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Architecture compliant: Ready for PhonePe, Google Pay, Paytm UPI intent integration. Platform retains a transparent 10% fee to maintain COATC servers.
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={handleClose} type="button">
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
            >
              <Heart className="w-4 h-4 mr-1 fill-white" />
              <span>Simulate Support ₹{currentAmount}</span>
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};
