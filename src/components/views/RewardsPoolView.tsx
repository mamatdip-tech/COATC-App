import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  Sparkles,
  ShieldCheck,
  TrendingUp,
  AlertTriangle,
  HelpCircle,
  IndianRupee,
  Eye,
  Clock,
  Layers,
  Award,
  ArrowUpRight,
  Info,
} from 'lucide-react';
import { Card, Badge, Button } from '../common/UIComponents';
import { Modal } from '../common/Modal';

export const RewardsPoolView: React.FC = () => {
  const { monetizationConfig, payoutRequests, requestPayout, creators } = useApp();
  const { userProfile } = useAuth();

  const [isPayoutModalOpen, setIsPayoutModalOpen] = useState(false);
  const [payoutMethod, setPayoutMethod] = useState<'UPI' | 'Bank Transfer'>('UPI');
  const [upiId, setUpiId] = useState('creator@okhdfcbank');
  const [payoutAmount, setPayoutAmount] = useState(1200);

  // Demo creator metrics
  const activeCreator = creators[0];

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (payoutAmount < monetizationConfig.minimumPayoutThreshold) {
      alert(`Minimum payout threshold is ₹${monetizationConfig.minimumPayoutThreshold}`);
      return;
    }
    await requestPayout(
      activeCreator.id,
      activeCreator.name,
      payoutAmount,
      payoutMethod,
      upiId
    );
    setIsPayoutModalOpen(false);
    alert('Payout request submitted for administrative review & clearance!');
  };

  return (
    <div className="space-y-8 pb-16">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-stone-900 via-amber-950 to-stone-900 text-white p-6 sm:p-10 border border-amber-900/40 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
          <Sparkles className="w-64 h-64 text-amber-400" />
        </div>

        <div className="max-w-3xl space-y-3 z-10 relative">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold border border-amber-500/30">
            <Sparkles className="w-3.5 h-3.5" />
            <span>COATC Monetization Architecture</span>
          </div>

          <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-white">
            Creator Rewards Pool System
          </h1>

          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
            A fair, transparent revenue-sharing model tailored for Odisha's devotional singers, Mridanga masters, and video creators. No deceptive fixed per-view promises — revenue is allocated from a verified community engagement pool.
          </p>

          <div className="pt-2 flex items-center gap-2">
            <span className="text-xs bg-amber-400/10 text-amber-300 px-2.5 py-1 rounded-lg border border-amber-400/20 font-mono">
              Status: MVP Ready (Real money transfers inactive during preview phase)
            </span>
          </div>
        </div>
      </div>

      {/* Conceptual Formula Callout */}
      <div className="p-5 bg-amber-50 rounded-2xl border border-amber-200/80 space-y-3">
        <div className="flex items-center gap-2">
          <Info className="w-5 h-5 text-amber-700 shrink-0" />
          <h3 className="font-display font-bold text-stone-900 text-sm">
            The Creator Rewards Formula
          </h3>
        </div>
        <div className="p-3 bg-white rounded-xl border border-amber-200 text-stone-800 font-mono text-xs sm:text-sm leading-relaxed overflow-x-auto">
          Creator Reward = Creator Rewards Pool × Creator's Qualified Engagement Share
        </div>
        <p className="text-xs text-stone-600 leading-relaxed">
          * Where <strong>Qualified Engagement Share</strong> takes into account verified non-automated watch duration (minimum {monetizationConfig.minQualifiedWatchSeconds}s threshold), unique devotees, authenticated likes, and saves. YouTube embeds do not pull from this pool.
        </p>
      </div>

      {/* Live Pool Dashboard Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4 border-stone-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Platform Revenue (Est.)</span>
            <span className="p-1.5 bg-amber-100 text-amber-800 rounded-lg">
              <IndianRupee className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="font-display font-extrabold text-2xl text-stone-900">
              ₹{monetizationConfig.totalPlatformRevenueDemo.toLocaleString('en-IN')}
            </span>
            <span className="block text-[11px] text-stone-500 mt-0.5">Sponsorships & Ads</span>
          </div>
        </Card>

        <Card className="p-4 border-amber-200 bg-amber-50/40">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-900">Creator Pool Share</span>
            <span className="p-1.5 bg-amber-600 text-white rounded-lg">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="font-display font-extrabold text-2xl text-amber-800">
              ₹{monetizationConfig.creatorPoolDemo.toLocaleString('en-IN')}
            </span>
            <span className="block text-[11px] text-amber-700 mt-0.5 font-medium">
              {monetizationConfig.creatorRewardPoolPercent}% of platform revenue
            </span>
          </div>
        </Card>

        <Card className="p-4 border-stone-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Qualified Views Threshold</span>
            <span className="p-1.5 bg-emerald-100 text-emerald-800 rounded-lg">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="font-display font-extrabold text-2xl text-stone-900">
              {monetizationConfig.minQualifiedWatchSeconds}s
            </span>
            <span className="block text-[11px] text-stone-500 mt-0.5">Continuous legitimate stream</span>
          </div>
        </Card>

        <Card className="p-4 border-stone-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-stone-500">Min. Payout Threshold</span>
            <span className="p-1.5 bg-blue-100 text-blue-800 rounded-lg">
              <Award className="w-4 h-4" />
            </span>
          </div>
          <div className="mt-2">
            <span className="font-display font-extrabold text-2xl text-stone-900">
              ₹{monetizationConfig.minimumPayoutThreshold}
            </span>
            <span className="block text-[11px] text-stone-500 mt-0.5">UPI / NEFT Clearance</span>
          </div>
        </Card>
      </div>

      {/* Creator Prototype Balance Simulation */}
      <Card className="p-6 border-stone-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
              Creator Preview Persona
            </span>
            <h3 className="font-display font-bold text-lg text-stone-900 mt-1">
              {activeCreator.name} — Current Earning Period
            </h3>
            <p className="text-xs text-stone-500">
              Informational placeholder calculation based on verified viewer telemetry
            </p>
          </div>

          <Button
            variant="primary"
            onClick={() => setIsPayoutModalOpen(true)}
            size="sm"
          >
            <span>Request Demo Payout</span>
            <ArrowUpRight className="w-4 h-4 ml-1" />
          </Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-100">
            <span className="text-stone-400 block text-[10px] uppercase font-bold">Estimated Earnings</span>
            <span className="font-display font-extrabold text-lg text-amber-700">₹2,450</span>
            <span className="text-[10px] text-stone-400 block mt-0.5">Subject to audit</span>
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-100">
            <span className="text-stone-400 block text-[10px] uppercase font-bold">Qualified Views</span>
            <span className="font-display font-extrabold text-lg text-stone-900">
              {activeCreator.qualifiedViews.toLocaleString()}
            </span>
            <span className="text-[10px] text-emerald-600 block mt-0.5">Non-bot verified</span>
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-100">
            <span className="text-stone-400 block text-[10px] uppercase font-bold">Pending Clearance</span>
            <span className="font-display font-extrabold text-lg text-stone-900">₹1,200</span>
            <span className="text-[10px] text-stone-400 block mt-0.5">Current cycle</span>
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-100">
            <span className="text-stone-400 block text-[10px] uppercase font-bold">Paid Balance</span>
            <span className="font-display font-extrabold text-lg text-stone-900">₹1,250</span>
            <span className="text-[10px] text-stone-400 block mt-0.5">Historical UPI</span>
          </div>
        </div>
      </Card>

      {/* Rules & Anti-Fraud Architecture Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs text-stone-600">
        <div className="p-4 bg-white rounded-2xl border border-stone-200/80 space-y-2">
          <h4 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            Eligibility & Rights Protection
          </h4>
          <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>Creator must maintain a verified devotional profile without strikes.</li>
            <li>Content must be original master recordings or legally permissible traditional Odia compositions.</li>
            <li>YouTube-linked embeds are designated as non-monetizable under COATC's pool.</li>
            <li>No copyright infringement on established record labels or other troupes.</li>
          </ul>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-stone-200/80 space-y-2">
          <h4 className="font-bold text-sm text-stone-900 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            Anti-Fraud Signals & Audit System
          </h4>
          <ul className="space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>Duplicate repeated views from identical IP or browser sessions are flagged.</li>
            <li>Abnormally fast rapid-fire video skips are disqualified from duration counters.</li>
            <li>Spike detection triggers administrative review before any monthly pool distribution.</li>
            <li>No automatic punitive bans — accounts are placed in "Under Review" for human verification.</li>
          </ul>
        </div>
      </div>

      {/* Payout Request Modal */}
      <Modal
        isOpen={isPayoutModalOpen}
        onClose={() => setIsPayoutModalOpen(false)}
        title="Simulate Creator Payout Request"
        maxWidth="md"
      >
        <form onSubmit={handleRequestPayout} className="space-y-3.5">
          <div className="p-3 bg-amber-50 rounded-xl border border-amber-200/80 text-xs text-amber-900">
            Current withdrawable balance for <strong>{activeCreator.name}</strong>: <strong>₹1,200</strong>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Payout Amount (Min ₹{monetizationConfig.minimumPayoutThreshold})
            </label>
            <input
              type="number"
              min={monetizationConfig.minimumPayoutThreshold}
              max={1200}
              value={payoutAmount}
              onChange={(e) => setPayoutAmount(Number(e.target.value))}
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Payment Method
            </label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {(['UPI', 'Bank Transfer'] as const).map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setPayoutMethod(m)}
                  className={`p-2.5 rounded-xl border font-bold ${
                    payoutMethod === m
                      ? 'border-amber-600 bg-amber-50 text-amber-900'
                      : 'border-stone-200 text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {payoutMethod === 'UPI' ? (
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Virtual Payment Address (VPA / UPI ID)
              </label>
              <input
                type="text"
                required
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="artist@okhdfcbank"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          ) : (
            <div className="space-y-2 text-xs">
              <input
                type="text"
                placeholder="Bank Account Number"
                className="w-full p-2.5 border border-stone-200 rounded-xl outline-none"
              />
              <input
                type="text"
                placeholder="IFSC Code (e.g. SBIN0001234)"
                className="w-full p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              type="button"
              onClick={() => setIsPayoutModalOpen(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Submit Request
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
