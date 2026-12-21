import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  ShieldAlert,
  Settings,
  Users,
  Film,
  Calendar,
  IndianRupee,
  CheckCircle,
  XCircle,
  Clock,
  Sparkles,
  Save,
  Check,
  Tag,
  MapPin,
  Trash2,
  Plus,
} from 'lucide-react';
import { Card, Badge, Button } from '../common/UIComponents';
import { ODISHA_DISTRICTS } from '../../config/districts';

export const AdminView: React.FC = () => {
  const { userProfile } = useAuth();
  const {
    monetizationConfig,
    updateMonetizationConfig,
    teams,
    artists,
    creators,
    videos,
    events,
    payoutRequests,
    processPayout,
    bookings,
    categories,
    addCategory,
    removeCategory,
    toggleTeamVerification,
    toggleArtistVerification,
    toggleCreatorVerification,
    toggleCreatorMonetization,
    reports,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'verifications' | 'categories' | 'districts' | 'config' | 'payouts' | 'reports'>('verifications');

  // Monetization control form state
  const [platformFee, setPlatformFee] = useState(monetizationConfig.platformFeePercent);
  const [creatorPoolPercent, setCreatorPoolPercent] = useState(monetizationConfig.creatorRewardPoolPercent);
  const [minWatchSeconds, setMinWatchSeconds] = useState(monetizationConfig.minQualifiedWatchSeconds);
  const [minPayout, setMinPayout] = useState(monetizationConfig.minimumPayoutThreshold);
  const [totalRev, setTotalRev] = useState(monetizationConfig.totalPlatformRevenueDemo);

  const [newCatInput, setNewCatInput] = useState('');

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const creatorPoolCalculated = Math.round((Number(totalRev) * Number(creatorPoolPercent)) / 100);
    updateMonetizationConfig({
      platformFeePercent: Number(platformFee),
      creatorRewardPoolPercent: Number(creatorPoolPercent),
      minQualifiedWatchSeconds: Number(minWatchSeconds),
      minimumPayoutThreshold: Number(minPayout),
      totalPlatformRevenueDemo: Number(totalRev),
      creatorPoolDemo: creatorPoolCalculated,
    });
    alert('Platform parameters updated successfully!');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatInput.trim()) return;
    addCategory(newCatInput.trim());
    setNewCatInput('');
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Admin Header */}
      <div className="bg-stone-900 text-white p-6 rounded-3xl border border-stone-800 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-stone-950 uppercase">
              Root Authority
            </span>
            <span className="text-xs text-stone-400">mamatdip@gmail.com</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl mt-1 tracking-tight text-white">
            COATC Platform Administration
          </h1>
          <p className="text-xs text-stone-400 mt-0.5">
            Manage verifications, all 30 districts, categories, creator rewards pool, and content safety.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="verified">Secure Admin Session</Badge>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-stone-200 text-xs font-semibold overflow-x-auto pb-0.5">
        {[
          { id: 'verifications', label: `Verifications (${teams.length + artists.length + creators.length})` },
          { id: 'categories', label: `Categories (${categories.length})` },
          { id: 'districts', label: `Districts (${ODISHA_DISTRICTS.length})` },
          { id: 'config', label: 'Pool & Economics' },
          { id: 'payouts', label: `Payout Requests (${payoutRequests.length})` },
          { id: 'reports', label: `Reports (${reports.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as any)}
            className={`py-2 px-3.5 border-b-2 font-bold transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* VERIFICATIONS TAB */}
      {activeTab === 'verifications' && (
        <div className="space-y-5">
          {/* Teams Table */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-stone-900">
              Performing Teams & Troupes Verification
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-400 font-semibold">
                    <th className="pb-2">Troupe Name</th>
                    <th className="pb-2">Type</th>
                    <th className="pb-2">District</th>
                    <th className="pb-2">Lead Performer</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {teams.map((t) => (
                    <tr key={t.id} className="py-2">
                      <td className="py-2.5 font-bold text-stone-900">{t.name}</td>
                      <td className="py-2.5 capitalize text-stone-600">{t.teamType || 'kirtan'}</td>
                      <td className="py-2.5 text-stone-600">{t.districtName || t.location}</td>
                      <td className="py-2.5 text-stone-600">{t.leadSinger}</td>
                      <td className="py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            t.isVerified
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {t.isVerified ? 'Verified' : 'Pending Verification'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => toggleTeamVerification(t.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                            t.isVerified
                              ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {t.isVerified ? 'Revoke' : 'Approve'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Individual Artists Table */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-stone-900">
              Individual Artists Verification
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-400 font-semibold">
                    <th className="pb-2">Artist Name</th>
                    <th className="pb-2">District</th>
                    <th className="pb-2">Experience</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {artists.map((a) => (
                    <tr key={a.id} className="py-2">
                      <td className="py-2.5 font-bold text-stone-900">{a.name}</td>
                      <td className="py-2.5 text-stone-600">{a.districtName}</td>
                      <td className="py-2.5 text-stone-600 truncate max-w-xs">{a.experience}</td>
                      <td className="py-2.5">
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            a.isVerified
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {a.isVerified ? 'Verified' : 'Pending'}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => toggleArtistVerification(a.id)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                            a.isVerified
                              ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {a.isVerified ? 'Revoke' : 'Approve'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Creators Table */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-3">
            <h3 className="font-bold text-sm text-stone-900">
              Creators Monetization & Verification
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-400 font-semibold">
                    <th className="pb-2">Creator Name</th>
                    <th className="pb-2">District</th>
                    <th className="pb-2">Watch Hours</th>
                    <th className="pb-2">Verified</th>
                    <th className="pb-2">Monetization</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {creators.map((c) => (
                    <tr key={c.id} className="py-2">
                      <td className="py-2.5 font-bold text-stone-900">{c.name}</td>
                      <td className="py-2.5 text-stone-600">{c.districtName || c.location}</td>
                      <td className="py-2.5 text-stone-600">{c.watchTimeHours} hrs</td>
                      <td className="py-2.5">
                        <button
                          onClick={() => toggleCreatorVerification(c.id)}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            c.isVerified
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-stone-100 text-stone-600'
                          }`}
                        >
                          {c.isVerified ? 'Verified' : 'Unverified'}
                        </button>
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            c.monetizationStatus === 'eligible'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {c.monetizationStatus.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => toggleCreatorMonetization(c.id)}
                          className="px-2.5 py-1 rounded-lg text-xs font-bold bg-stone-100 hover:bg-stone-200 text-stone-800"
                        >
                          Toggle Pool Access
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CATEGORIES TAB */}
      {activeTab === 'categories' && (
        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-stone-900">Cultural & Performance Categories</h3>
            <p className="text-xs text-stone-500">
              Manage genres, performing arts styles, and traditional classifications used across COATC.
            </p>
          </div>

          <form onSubmit={handleAddCategory} className="flex gap-2">
            <input
              type="text"
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              placeholder="e.g. Ranapa Nacha, Chhau Dance, Daskathia..."
              className="text-xs p-2.5 border border-stone-200 rounded-xl outline-none flex-1 focus:ring-2 focus:ring-amber-500/20"
            />
            <Button variant="primary" type="submit" className="py-2 px-4 text-xs font-bold flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" />
              <span>Add Category</span>
            </Button>
          </form>

          <div className="flex flex-wrap gap-2 pt-2">
            {categories.map((cat) => (
              <span
                key={cat}
                className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-800 flex items-center gap-2 group"
              >
                <span>{cat}</span>
                <button
                  type="button"
                  onClick={() => removeCategory(cat)}
                  className="text-stone-400 hover:text-rose-600 transition-colors"
                  title="Remove Category"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* DISTRICTS TAB */}
      {activeTab === 'districts' && (
        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-stone-900">
              Odisha Districts Registry (All 30 Official Districts)
            </h3>
            <p className="text-xs text-stone-500">
              Every district includes major cultural centers and active towns for precise localization.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {ODISHA_DISTRICTS.map((dist) => (
              <div
                key={dist.id}
                className="p-3 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900">{dist.name}</span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                    Active
                  </span>
                </div>
                <div className="text-[11px] text-stone-500 line-clamp-1">
                  Towns: {dist.towns.join(', ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* POOL & ECONOMICS TAB */}
      {activeTab === 'config' && (
        <form onSubmit={handleSaveConfig} className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs space-y-5">
          <div>
            <h3 className="font-bold text-sm text-stone-900">Platform Economics & Reward Pool Parameters</h3>
            <p className="text-xs text-stone-500">
              Configure transparent revenue shares and engagement thresholds for original Odia creators.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Creator Reward Pool (% of Platform Revenue)
              </label>
              <input
                type="number"
                min="10"
                max="90"
                value={creatorPoolPercent}
                onChange={(e) => setCreatorPoolPercent(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
              <span className="text-[10px] text-stone-400 mt-1 block">Default: 55%</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Platform Operating Fee (%)
              </label>
              <input
                type="number"
                min="5"
                max="50"
                value={platformFee}
                onChange={(e) => setPlatformFee(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Qualified View Minimum Watch Seconds
              </label>
              <input
                type="number"
                min="10"
                max="300"
                value={minWatchSeconds}
                onChange={(e) => setMinWatchSeconds(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
              <span className="text-[10px] text-stone-400 mt-1 block">
                Views under this duration do not count towards monetization.
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Minimum Payout Threshold (₹)
              </label>
              <input
                type="number"
                min="100"
                max="5000"
                value={minPayout}
                onChange={(e) => setMinPayout(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Monthly Demo Revenue Baseline (₹)
              </label>
              <input
                type="number"
                step="5000"
                value={totalRev}
                onChange={(e) => setTotalRev(Number(e.target.value))}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <Button variant="primary" type="submit" className="py-2.5 px-6 font-bold shadow-md">
              Save Parameters
            </Button>
          </div>
        </form>
      )}

      {/* PAYOUT REQUESTS TAB */}
      {activeTab === 'payouts' && (
        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-stone-900">Pending & Processed Creator Payouts</h3>
            <p className="text-xs text-stone-500">
              Review and record withdrawals for verified creators in the demo pool.
            </p>
          </div>

          {payoutRequests.length > 0 ? (
            <div className="space-y-2.5">
              {payoutRequests.map((p) => (
                <div
                  key={p.id}
                  className="p-3 bg-stone-50 rounded-2xl border border-stone-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-stone-900 text-sm">
                      ₹{p.amount.toLocaleString('en-IN')} to {p.creatorName}
                    </span>
                    <p className="text-stone-500 mt-0.5">
                      Method: {p.paymentMethod} {p.upiId ? `(${p.upiId})` : ''} • Requested:{' '}
                      {new Date(p.requestedAt).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                        p.status === 'Processed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : p.status === 'Rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {p.status}
                    </span>

                    {p.status === 'Requested' && (
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => processPayout(p.id, 'Processed')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => processPayout(p.id, 'Rejected', 'Invalid payment credentials')}
                          className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                        >
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-stone-500 italic py-6 text-center">
              No pending payout requests currently.
            </p>
          )}
        </div>
      )}

      {/* REPORTS TAB */}
      {activeTab === 'reports' && (
        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div>
            <h3 className="font-bold text-sm text-stone-900">Safety & Copyright Moderation Queue</h3>
            <p className="text-xs text-stone-500">
              Community flags, DMCA copyright notices, and content review triggers.
            </p>
          </div>

          {reports.length > 0 ? (
            <div className="space-y-2.5">
              {reports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-900">
                      Target: {rep.targetType} #{rep.targetId}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-stone-600">Reason: {rep.reason}</p>
                  <p className="text-stone-500">{rep.details}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-stone-500">
              <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-1.5" />
              <span>Queue is clear. No active content violations reported.</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminView;
