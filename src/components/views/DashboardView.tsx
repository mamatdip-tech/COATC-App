import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useApp } from '../../context/AppContext';
import {
  Calendar,
  Clock,
  MapPin,
  CheckCircle2,
  XCircle,
  Clock3,
  Heart,
  Video,
  Users,
  Sparkles,
  MessageSquare,
  TrendingUp,
  Music,
  Flame,
  Award,
  DollarSign,
  Send,
} from 'lucide-react';
import { Card, Badge, Button } from '../common/UIComponents';
import { BookingEnquiry, BookingStatus, UserRole } from '../../types';

export const DashboardView: React.FC = () => {
  const { userProfile, loginAsDemoUser } = useAuth();
  const {
    bookings,
    updateBookingStatus,
    teams,
    artists,
    creators,
    events,
    followers,
    videos,
    monetizationConfig,
    requestPayout,
    payoutRequests,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'events' | 'creator_earnings'>('overview');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [responseModalBooking, setResponseModalBooking] = useState<BookingEnquiry | null>(null);
  const [responseStatus, setResponseStatus] = useState<BookingStatus>('Confirmed');
  const [responseNote, setResponseNote] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('1000');
  const [payoutUPI, setPayoutUPI] = useState('artist@okaxis');
  const [payoutSuccess, setPayoutSuccess] = useState(false);

  if (!userProfile) {
    return (
      <div className="text-center py-20 bg-white rounded-3xl border border-stone-200 space-y-4">
        <Sparkles className="w-12 h-12 text-amber-600 mx-auto" />
        <h2 className="font-display font-bold text-xl text-stone-900">Sign In to View Your Hub</h2>
        <p className="text-xs text-stone-500 max-w-sm mx-auto">
          Access your bookings, troupe management, creator analytics, or saved cultural favourites.
        </p>
      </div>
    );
  }

  const role = userProfile.primaryRole || userProfile.role || 'fan';

  // Find associated profiles
  const myArtist = artists.find(
    (a) => a.id === userProfile.artistId || a.ownerId === userProfile.id || a.name.includes(userProfile.displayName)
  ) || artists[0];

  const myTeam = teams.find(
    (t) => t.id === userProfile.teamId || t.ownerId === userProfile.id || t.name.includes(userProfile.displayName)
  ) || teams[0];

  const myCreator = creators.find(
    (c) => c.id === userProfile.creatorId || c.userId === userProfile.id || c.name.includes(userProfile.displayName)
  ) || creators[0];

  // Filter bookings based on role
  const isPerformer = ['artist', 'kirtan_team', 'danda', 'krushnaguru'].includes(role);

  const relevantBookings = bookings.filter((b) => {
    if (role === 'artist') {
      return b.targetType === 'artist' || b.targetId === myArtist?.id;
    }
    if (['kirtan_team', 'danda', 'krushnaguru'].includes(role)) {
      return b.targetType === 'team' || b.targetId === myTeam?.id || b.teamId === myTeam?.id;
    }
    // Fan or organizer sees what they requested
    return b.requesterId === userProfile.id || b.userId === userProfile.id;
  });

  const filteredBookings = relevantBookings.filter((b) => {
    if (statusFilter === 'all') return true;
    return b.status.toLowerCase() === statusFilter.toLowerCase();
  });

  const handleSaveResponse = () => {
    if (!responseModalBooking) return;
    updateBookingStatus(responseModalBooking.id, responseStatus, responseNote);
    setResponseModalBooking(null);
    setResponseNote('');
  };

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(payoutAmount);
    if (!amt || amt < 500) {
      alert('Minimum payout threshold is ₹500.');
      return;
    }
    await requestPayout(myCreator.id, myCreator.name, amt, 'UPI', payoutUPI);
    setPayoutSuccess(true);
    setTimeout(() => setPayoutSuccess(false), 4000);
  };

  return (
    <div className="space-y-6 pb-16">
      {/* User Header Profile Card */}
      <div className="bg-white p-6 rounded-3xl border border-stone-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white font-display font-extrabold text-2xl flex items-center justify-center shadow-md shrink-0">
            {userProfile.displayName[0] || 'O'}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-bold text-xl text-stone-900">
                {userProfile.displayName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                {role.replace('_', ' ').toUpperCase()}
              </span>
              {userProfile.isVerified && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Verified
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 mt-0.5">
              {userProfile.email} • {userProfile.town || userProfile.districtName || 'Bhubaneswar'},{' '}
              {userProfile.districtName || 'Odisha'}
            </p>
          </div>
        </div>

        {/* Quick Role Switcher Inside Dashboard */}
        <div className="bg-stone-50 p-2.5 rounded-2xl border border-stone-200/80 text-xs w-full md:w-auto">
          <span className="text-[11px] font-bold text-stone-500 block mb-1.5">
            Switch Dashboard Role:
          </span>
          <div className="grid grid-cols-4 sm:grid-cols-4 gap-1">
            {[
              { id: 'fan', label: 'Fan' },
              { id: 'artist', label: 'Artist' },
              { id: 'kirtan_team', label: 'Kirtan' },
              { id: 'danda', label: 'Danda' },
              { id: 'krushnaguru', label: 'Krushnaguru' },
              { id: 'creator', label: 'Creator' },
              { id: 'organizer', label: 'Organizer' },
              { id: 'admin', label: 'Admin' },
            ].map((r) => (
              <button
                key={r.id}
                onClick={() => loginAsDemoUser(r.id as UserRole)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors ${
                  role === r.id
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white border border-stone-200 text-stone-600 hover:bg-stone-100'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-stone-200 text-xs font-semibold gap-1">
        <button
          onClick={() => setActiveTab('overview')}
          className={`py-2 px-4 border-b-2 font-bold transition-colors ${
            activeTab === 'overview'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('bookings')}
          className={`py-2 px-4 border-b-2 font-bold transition-colors flex items-center gap-1.5 ${
            activeTab === 'bookings'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <span>{isPerformer ? 'Booking Enquiries Received' : 'My Booking Requests'}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800 font-bold">
            {relevantBookings.length}
          </span>
        </button>

        {role === 'creator' && (
          <button
            onClick={() => setActiveTab('creator_earnings')}
            className={`py-2 px-4 border-b-2 font-bold transition-colors flex items-center gap-1.5 ${
              activeTab === 'creator_earnings'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <span>Monetization & Payouts</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-bold">
              Pool
            </span>
          </button>
        )}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Metrics based on Role */}
          {role === 'artist' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Performance Fee</span>
                <span className="text-lg font-extrabold text-amber-700">
                  ₹{myArtist.startingPrice.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Total Followers</span>
                <span className="text-lg font-extrabold text-stone-900">
                  {myArtist.followersCount.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Enquiries Received</span>
                <span className="text-lg font-extrabold text-stone-900">
                  {relevantBookings.length}
                </span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Booking Status</span>
                <span className="text-xs font-bold text-emerald-600 block mt-1">Available for Shows</span>
              </div>
            </div>
          )}

          {['kirtan_team', 'danda', 'krushnaguru'].includes(role) && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Troupe Rating</span>
                <span className="text-lg font-extrabold text-amber-700">{myTeam.rating} ★</span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Active Artists</span>
                <span className="text-lg font-extrabold text-stone-900">{myTeam.membersCount} members</span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Booking Enquiries</span>
                <span className="text-lg font-extrabold text-stone-900">{relevantBookings.length}</span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Starting Fee</span>
                <span className="text-lg font-extrabold text-amber-700">
                  ₹{myTeam.startingPrice.toLocaleString('en-IN')}
                </span>
              </div>
            </div>
          )}

          {role === 'creator' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Qualified Views</span>
                <span className="text-lg font-extrabold text-stone-900">
                  {myCreator.qualifiedViews.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Watch Hours</span>
                <span className="text-lg font-extrabold text-stone-900">{myCreator.watchTimeHours} hrs</span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Estimated Rewards</span>
                <span className="text-lg font-extrabold text-emerald-600">₹4,250</span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Status</span>
                <span className="text-xs font-bold text-emerald-700 block mt-1">Pool Eligible</span>
              </div>
            </div>
          )}

          {/* Quick Enquiries Preview */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-stone-900">
                {isPerformer ? 'Recent Booking Enquiries' : 'Your Enquiries to Troupes & Artists'}
              </h3>
              <button
                onClick={() => setActiveTab('bookings')}
                className="text-xs font-bold text-amber-700 hover:underline"
              >
                View All
              </button>
            </div>

            {relevantBookings.length > 0 ? (
              <div className="space-y-2.5">
                {relevantBookings.slice(0, 3).map((b) => (
                  <div
                    key={b.id}
                    className="p-3 bg-stone-50 rounded-2xl border border-stone-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <span className="font-bold text-stone-900 block text-sm">{b.eventType}</span>
                      <p className="text-stone-500 mt-0.5">
                        {isPerformer ? `From: ${b.requesterName}` : `To: ${b.targetName}`} • Date:{' '}
                        <strong>{b.eventDate}</strong> • Location: {b.eventTown}, {b.eventDistrict}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                          b.status === 'Confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : b.status === 'Completed'
                            ? 'bg-blue-100 text-blue-800'
                            : b.status === 'Cancelled' || b.status === 'Rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {b.status}
                      </span>
                      {isPerformer && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => setResponseModalBooking(b)}
                          className="py-1 px-2.5 text-xs font-semibold"
                        >
                          Respond
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-stone-500 italic py-4 text-center">
                No booking enquiries yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* BOOKINGS TAB */}
      {activeTab === 'bookings' && (
        <div className="space-y-4">
          {/* Status Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            <span className="text-stone-400 font-semibold shrink-0 text-[11px] mr-1">Status:</span>
            {['all', 'Pending', 'Contacted', 'Confirmed', 'Completed', 'Cancelled', 'Rejected'].map(
              (s) => (
                <button
                  key={s}
                  onClick={() => setStatusFilter(s)}
                  className={`px-3 py-1 rounded-full font-bold transition-colors shrink-0 ${
                    statusFilter.toLowerCase() === s.toLowerCase()
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {s.charAt(0).toUpperCase() + s.slice(1)}
                </button>
              )
            )}
          </div>

          {filteredBookings.length > 0 ? (
            <div className="space-y-3">
              {filteredBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-3 text-xs"
                >
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-stone-900">{b.eventType}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                            b.status === 'Confirmed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : b.status === 'Completed'
                              ? 'bg-blue-100 text-blue-800'
                              : b.status === 'Cancelled' || b.status === 'Rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {b.status}
                        </span>
                      </div>
                      <span className="text-stone-500 text-[11px]">
                        Target: <strong>{b.targetName}</strong> ({b.targetType})
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] text-stone-400 block">Offered Budget</span>
                      <span className="font-bold text-amber-700 text-xs sm:text-sm">{b.budget}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-stone-600">
                    <div>
                      <span className="text-[10px] text-stone-400 block">Date & Time</span>
                      <span className="font-medium text-stone-800">
                        {b.eventDate} at {b.eventTime}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-stone-400 block">District & Town</span>
                      <span className="font-medium text-stone-800">
                        {b.eventTown}, {b.eventDistrict}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-stone-400 block">Contact Requester</span>
                      <span className="font-medium text-stone-800">
                        {b.requesterName} ({b.requesterPhone})
                      </span>
                    </div>
                  </div>

                  {b.message && (
                    <div className="p-2.5 bg-stone-50 rounded-xl border border-stone-200/80 text-stone-700">
                      <span className="text-[10px] font-bold text-stone-400 block">Note / Message:</span>
                      <p className="mt-0.5 text-stone-600">{b.message}</p>
                    </div>
                  )}

                  {b.responseNote && (
                    <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200/80 text-amber-900">
                      <span className="text-[10px] font-bold text-amber-800 block">
                        Troupe Response Note:
                      </span>
                      <p className="mt-0.5 text-amber-900 font-medium">{b.responseNote}</p>
                    </div>
                  )}

                  {isPerformer && (
                    <div className="pt-1 flex items-center justify-end gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setResponseModalBooking(b)}
                        className="py-1 px-3 text-xs"
                      >
                        Update Status / Reply
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-stone-200">
              <Calendar className="w-10 h-10 text-stone-300 mx-auto mb-2" />
              <h3 className="font-bold text-stone-700 text-sm">No enquiries found in this status</h3>
              <p className="text-xs text-stone-500 mt-1">Check other filter categories or request a new booking.</p>
            </div>
          )}
        </div>
      )}

      {/* CREATOR EARNINGS TAB */}
      {activeTab === 'creator_earnings' && (
        <div className="space-y-5">
          <div className="bg-gradient-to-r from-emerald-800 to-teal-700 rounded-3xl p-6 text-white shadow-md space-y-3">
            <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-xs font-bold">
              Transparent Creator Rewards Architecture
            </span>
            <h2 className="text-xl sm:text-2xl font-extrabold">
              COATC Creator Engagement Pool Model
            </h2>
            <p className="text-xs sm:text-sm text-emerald-100 max-w-2xl leading-relaxed">
              In this MVP architecture, 55% of platform sponsorship revenue is allocated to verified
              original devotional content creators based on qualified watch time and views.
            </p>

            <div className="pt-2 grid grid-cols-2 sm:grid-cols-4 gap-2 text-stone-900">
              <div className="bg-white p-3 rounded-2xl text-center">
                <span className="text-[10px] text-stone-500 block">Total Pool</span>
                <span className="font-extrabold text-sm sm:text-base text-stone-900">₹1,37,500</span>
              </div>
              <div className="bg-white p-3 rounded-2xl text-center">
                <span className="text-[10px] text-stone-500 block">Your Share</span>
                <span className="font-extrabold text-sm sm:text-base text-emerald-700">₹4,250</span>
              </div>
              <div className="bg-white p-3 rounded-2xl text-center">
                <span className="text-[10px] text-stone-500 block">Pending Balance</span>
                <span className="font-extrabold text-sm sm:text-base text-stone-900">₹2,800</span>
              </div>
              <div className="bg-white p-3 rounded-2xl text-center">
                <span className="text-[10px] text-stone-500 block">Min Threshold</span>
                <span className="font-extrabold text-sm sm:text-base text-stone-900">₹500</span>
              </div>
            </div>
          </div>

          {/* Payout Request Card */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-sm text-stone-900">Request Payout (MVP Demo Flow)</h3>
              <p className="text-xs text-stone-500">
                Creators can request balance withdrawal via UPI or NEFT. Admin reviews and processes requests.
              </p>
            </div>

            {payoutSuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Payout request submitted successfully! Admin will review in the dashboard.</span>
              </div>
            )}

            <form onSubmit={handleRequestPayout} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Withdrawal Amount (₹)
                </label>
                <input
                  type="number"
                  min="500"
                  max="2800"
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">UPI ID</label>
                <input
                  type="text"
                  value={payoutUPI}
                  onChange={(e) => setPayoutUPI(e.target.value)}
                  placeholder="e.g. artist@upi"
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
                />
              </div>

              <div className="flex items-end">
                <Button
                  variant="primary"
                  type="submit"
                  className="w-full py-2.5 font-bold shadow-md text-xs"
                >
                  Submit Payout Request
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* STATUS RESPONSE MODAL */}
      {responseModalBooking && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl space-y-4 border border-stone-200">
            <h3 className="font-bold text-sm text-stone-900">
              Respond to Enquiry: {responseModalBooking.eventType}
            </h3>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Update Status</label>
              <select
                value={responseStatus}
                onChange={(e) => setResponseStatus(e.target.value as BookingStatus)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none"
              >
                <option value="Contacted">Contacted (In Discussion)</option>
                <option value="Confirmed">Confirmed (Agreed to perform)</option>
                <option value="Completed">Completed (Performance Finished)</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Response Note / Schedule Confirmation
              </label>
              <textarea
                rows={3}
                value={responseNote}
                onChange={(e) => setResponseNote(e.target.value)}
                placeholder="Confirm timing, arrival requirements, sound arrangements, or reason if unavailable..."
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setResponseModalBooking(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSaveResponse}
                className="font-bold shadow-md"
              >
                Save & Update Requester
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardView;
