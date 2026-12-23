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
  AlertCircle,
  MailCheck,
  UserCog,
  Phone,
  Image as ImageIcon,
  Trash2,
  ExternalLink,
  Briefcase,
  ShieldCheck,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';
import { Card, Badge, Button } from '../common/UIComponents';
import { BookingEnquiry, BookingStatus } from '../../types';
import { ODISHA_DISTRICTS, getTownsForDistrict } from '../../config/districts';

interface DashboardViewProps {
  onOpenAuth?: (mode?: 'signin' | 'signup' | 'onboarding') => void;
  onOpenAdmin?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onOpenAuth, onOpenAdmin }) => {
  const {
    currentUser,
    userProfile,
    isAdmin,
    isSuperAdmin,
    updateProfileDetails,
    sendVerificationEmail,
    refreshAuthUser,
    recheckAdminAccess,
  } = useAuth();
  const {
    bookings,
    updateBookingStatus,
    teams,
    artists,
    creators,
    monetizationConfig,
    requestPayout,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'overview' | 'bookings' | 'creator_earnings' | 'profile'>('overview');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [responseModalBooking, setResponseModalBooking] = useState<BookingEnquiry | null>(null);
  const [responseStatus, setResponseStatus] = useState<BookingStatus>('Confirmed');
  const [responseNote, setResponseNote] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('1000');
  const [payoutUPI, setPayoutUPI] = useState('artist@okaxis');
  const [payoutSuccess, setPayoutSuccess] = useState(false);

  // Email verification feedback state
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verifyErr, setVerifyErr] = useState<string | null>(null);
  const [verifyBusy, setVerifyBusy] = useState(false);
  const [uidCopied, setUidCopied] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);
  const [adminCheckMsg, setAdminCheckMsg] = useState<string | null>(null);

  // Edit profile form state
  const [editName, setEditName] = useState(userProfile?.displayName || '');
  const [editPhotoURL, setEditPhotoURL] = useState(userProfile?.photoURL || '');
  const [editPhone, setEditPhone] = useState(userProfile?.phoneNumber || '');
  const [editBio, setEditBio] = useState(userProfile?.bio || '');
  const [editOrganizerName, setEditOrganizerName] = useState(userProfile?.organizerName || '');
  const [editGroupName, setEditGroupName] = useState(userProfile?.groupName || '');
  const [editSpecialization, setEditSpecialization] = useState(userProfile?.specialization || '');
  const [editExperience, setEditExperience] = useState(userProfile?.experience || '');
  const [editYoutubeUrl, setEditYoutubeUrl] = useState(userProfile?.youtubeUrl || '');
  const [editDistrictId, setEditDistrictId] = useState(userProfile?.districtId || 'khordha');
  const [editTown, setEditTown] = useState(
    userProfile?.town || getTownsForDistrict(userProfile?.districtId || 'khordha')[0] || 'Bhubaneswar'
  );
  const [headerAvatarFailed, setHeaderAvatarFailed] = useState(false);
  const [previewAvatarFailed, setPreviewAvatarFailed] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  React.useEffect(() => {
    if (userProfile) {
      setEditName(userProfile.displayName || '');
      setEditPhotoURL(userProfile.photoURL || '');
      setEditPhone(userProfile.phoneNumber || '');
      setEditBio(userProfile.bio || '');
      setEditOrganizerName(userProfile.organizerName || '');
      setEditGroupName(userProfile.groupName || '');
      setEditSpecialization(userProfile.specialization || '');
      setEditExperience(userProfile.experience || '');
      setEditYoutubeUrl(userProfile.youtubeUrl || '');
      const dId = userProfile.districtId || 'khordha';
      setEditDistrictId(dId);
      setEditTown(userProfile.town || getTownsForDistrict(dId)[0] || 'Bhubaneswar');
      setHeaderAvatarFailed(false);
      setPreviewAvatarFailed(false);
    }
  }, [userProfile]);

  const clearProfileFeedback = () => {
    if (profileSuccess) setProfileSuccess(null);
    if (profileError) setProfileError(null);
  };

  if (!currentUser || !userProfile) {
    return (
      <div className="text-center py-20 px-6 bg-white rounded-3xl border border-stone-200 space-y-4">
        <Sparkles className="w-12 h-12 text-amber-600 mx-auto" />
        <h2 className="font-display font-bold text-xl text-stone-900">Sign In to View Your Hub</h2>
        <p className="text-xs text-stone-500 max-w-sm mx-auto">
          Access your bookings, troupe management, creator analytics, or saved cultural favourites.
        </p>
        {onOpenAuth && (
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <Button variant="outline" size="sm" onClick={() => onOpenAuth('signin')}>
              Sign In
            </Button>
            <Button variant="primary" size="sm" onClick={() => onOpenAuth('signup')}>
              Join COATC
            </Button>
          </div>
        )}
      </div>
    );
  }

  const role = userProfile.primaryRole || userProfile.role || 'fan';

  // Find strictly associated profiles (never misattribute demo entities to real users)
  const myArtist = artists.find(
    (a) => (userProfile.artistId && a.id === userProfile.artistId) || a.ownerId === userProfile.id
  ) || null;

  const myTeam = teams.find(
    (t) => (userProfile.teamId && t.id === userProfile.teamId) || t.ownerId === userProfile.id
  ) || null;

  const myCreator = creators.find(
    (c) => (userProfile.creatorId && c.id === userProfile.creatorId) || c.userId === userProfile.id
  ) || null;

  // Filter bookings based on role
  const isPerformer = ['artist', 'kirtan_team', 'danda', 'krushnaguru'].includes(role);

  const relevantBookings = bookings.filter((b) => {
    if (role === 'artist' && myArtist) {
      return b.targetType === 'artist' && b.targetId === myArtist.id;
    }
    if (['kirtan_team', 'danda', 'krushnaguru'].includes(role) && myTeam) {
      return b.targetType === 'team' && (b.targetId === myTeam.id || b.teamId === myTeam.id);
    }
    // Fan, organizer, or performer without a linked troupe sees bookings they requested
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
    if (!myCreator) {
      alert('Please create a Creator profile before requesting payouts.');
      return;
    }
    const amt = Number(payoutAmount);
    if (!amt || amt < monetizationConfig.minimumPayoutThreshold) {
      alert(`Minimum payout threshold is ₹${monetizationConfig.minimumPayoutThreshold}.`);
      return;
    }
    await requestPayout(myCreator.id, myCreator.name, amt, 'UPI', payoutUPI);
    setPayoutSuccess(true);
    setTimeout(() => setPayoutSuccess(false), 4000);
  };

  const handleResendVerification = async () => {
    setVerifyBusy(true);
    setVerifyMsg(null);
    setVerifyErr(null);
    try {
      await sendVerificationEmail();
      setVerifyMsg('Verification email sent! Please check your inbox and spam folder.');
    } catch (err: unknown) {
      setVerifyErr(err instanceof Error ? err.message : 'Could not send verification email.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleRefreshVerification = async () => {
    setVerifyBusy(true);
    setVerifyMsg(null);
    setVerifyErr(null);
    try {
      await refreshAuthUser();
      setVerifyMsg('Account status refreshed.');
    } catch (err: unknown) {
      setVerifyErr(err instanceof Error ? err.message : 'Could not refresh status.');
    } finally {
      setVerifyBusy(false);
    }
  };

  const handleCopyUid = async () => {
    if (!currentUser?.uid) return;
    try {
      await navigator.clipboard.writeText(currentUser.uid);
      setUidCopied(true);
      setTimeout(() => setUidCopied(false), 2500);
    } catch {
      setAdminCheckMsg('Could not copy automatically. Please select and copy your UID below.');
    }
  };

  const handleRecheckAdmin = async () => {
    setCheckingAdmin(true);
    setAdminCheckMsg(null);
    try {
      const result = await recheckAdminAccess();
      setAdminCheckMsg(
        result.granted
          ? 'Admin access verified! You can now open the Admin Dashboard.'
          : result.message || 'No active admins document found yet for your UID.'
      );
    } catch {
      setAdminCheckMsg('Could not verify admin access right now.');
    } finally {
      setCheckingAdmin(false);
    }
  };

  const handleDistrictSelect = (dId: string) => {
    clearProfileFeedback();
    setEditDistrictId(dId);
    const nextTowns = getTownsForDistrict(dId);
    setEditTown(nextTowns[0] || '');
  };

  const isGroupRole = ['kirtan_team', 'danda', 'krushnaguru'].includes(role);
  const showsExperience = ['artist', 'kirtan_team', 'danda', 'krushnaguru', 'creator'].includes(role);
  const showsYoutube = ['artist', 'kirtan_team', 'danda', 'krushnaguru', 'creator'].includes(role);

  const specializationLabel =
    role === 'organizer'
      ? 'Event / Programme Focus (Optional)'
      : role === 'creator'
      ? 'Content Focus / Niche (Optional)'
      : role === 'fan'
      ? 'Favourite Cultural Interests (Optional)'
      : isGroupRole
      ? 'Performance Style / Category (Optional)'
      : 'Primary Skill / Art Form (Optional)';

  const specializationPlaceholder =
    role === 'organizer'
      ? 'e.g. Temple Jatra, Sankirtan Mahotsav, Wedding'
      : role === 'creator'
      ? 'e.g. Live Kirtan, Danda Nrutya, Bhajan Shorts'
      : role === 'fan'
      ? 'e.g. Pala, Kirtan, Bhajan, Danda Nrutya'
      : isGroupRole
      ? 'e.g. Sankirtan, Pala, Danda Nrutya, Bhajan'
      : 'e.g. Vocalist, Mridanga, Kartal, Odissi';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileSuccess(null);
    setProfileError(null);
    try {
      const safeTown = editTown.trim() || getTownsForDistrict(editDistrictId)[0] || '';
      await updateProfileDetails({
        displayName: editName,
        photoURL: editPhotoURL,
        phoneNumber: editPhone,
        bio: editBio,
        districtId: editDistrictId,
        town: safeTown,
        organizerName: role === 'organizer' ? editOrganizerName : undefined,
        groupName: isGroupRole ? editGroupName : undefined,
        specialization: editSpecialization,
        experience: showsExperience ? editExperience : undefined,
        youtubeUrl: showsYoutube ? editYoutubeUrl : undefined,
      });
      setHeaderAvatarFailed(false);
      setProfileSuccess('Profile saved to your Firestore account. Changes will load automatically next time you sign in.');
    } catch (err: unknown) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const presetEditTowns = getTownsForDistrict(editDistrictId);
  const editTowns =
    editTown && !presetEditTowns.includes(editTown)
      ? [editTown, ...presetEditTowns]
      : presetEditTowns;

  const trimmedPreviewPhoto = editPhotoURL.trim();
  const hasHttpsPreviewPhoto = trimmedPreviewPhoto.startsWith('https://') && !previewAvatarFailed;

  return (
    <div className="space-y-6 pb-16">
      {/* Incomplete onboarding banner */}
      {!userProfile.onboardingCompleted && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Complete your COATC profile setup</p>
              <p className="text-amber-800/90 mt-0.5">
                Choose your role (Artist, Kirtan Team, Danda, Krushnaguru, Creator, Organizer, or Fan) and Odisha district/town.
              </p>
            </div>
          </div>
          {onOpenAuth && (
            <Button variant="primary" size="sm" onClick={() => onOpenAuth('onboarding')}>
              Complete Setup
            </Button>
          )}
        </div>
      )}

      {/* Email verification banner for password accounts */}
      {currentUser && !currentUser.emailVerified && (
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-blue-900">
            <MailCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Verify your email address</p>
              <p className="text-blue-800/90 mt-0.5">
                We sent a verification link to <strong>{currentUser.email}</strong>.
              </p>
              {verifyMsg && <p className="text-emerald-700 font-semibold mt-1">{verifyMsg}</p>}
              {verifyErr && <p className="text-rose-700 font-semibold mt-1">{verifyErr}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button variant="outline" size="sm" disabled={verifyBusy} onClick={handleResendVerification}>
              Resend Email
            </Button>
            <Button variant="secondary" size="sm" disabled={verifyBusy} onClick={handleRefreshVerification}>
              Refresh
            </Button>
          </div>
        </div>
      )}

      {/* User Header Profile Card */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200/80 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          {userProfile.photoURL && !headerAvatarFailed ? (
            <img
              src={userProfile.photoURL}
              alt={userProfile.displayName}
              onError={() => setHeaderAvatarFailed(true)}
              className="w-16 h-16 rounded-2xl object-cover shadow-md shrink-0 border border-stone-200"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white font-display font-extrabold text-2xl flex items-center justify-center shadow-md shrink-0">
              {userProfile.displayName?.[0]?.toUpperCase() || 'O'}
            </div>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-bold text-xl text-stone-900 break-words">
                {userProfile.displayName}
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                {role.replace('_', ' ').toUpperCase()}
              </span>
              {isAdmin && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-stone-900 text-amber-400 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{isSuperAdmin ? 'SUPER ADMIN' : 'ADMIN'}</span>
                </span>
              )}
              {userProfile.isVerified && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  Verified
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 mt-0.5 break-all">
              {userProfile.email}
              {userProfile.districtName
                ? ` • ${userProfile.town ? `${userProfile.town}, ` : ''}${userProfile.districtName}`
                : ' • Location not set'}
            </p>
            <div className="mt-1.5 flex items-center gap-1.5 flex-wrap text-[11px] text-stone-500">
              <span>Auth UID:</span>
              <code className="px-1.5 py-0.5 rounded bg-stone-100 border border-stone-200 text-stone-700 font-mono text-[10px] break-all">
                {currentUser.uid}
              </code>
              <button
                type="button"
                onClick={() => void handleCopyUid()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold transition-colors"
                title="Copy your Firebase Authentication UID"
              >
                {uidCopied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{uidCopied ? 'Copied' : 'Copy UID'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleRecheckAdmin()}
                disabled={checkingAdmin}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold transition-colors disabled:opacity-60"
                title="Re-check admin access from Firestore"
              >
                <RefreshCw className={`w-3 h-3 ${checkingAdmin ? 'animate-spin' : ''}`} />
                <span>{checkingAdmin ? 'Checking...' : 'Check Admin'}</span>
              </button>
            </div>
            {adminCheckMsg && (
              <p className={`text-[11px] font-semibold mt-1 ${isAdmin ? 'text-emerald-700' : 'text-amber-800'}`}>
                {adminCheckMsg}
              </p>
            )}
            {userProfile.phoneNumber && (
              <p className="text-xs text-stone-500 mt-0.5 flex items-center gap-1">
                <Phone className="w-3 h-3 text-stone-400 shrink-0" />
                <span>{userProfile.phoneNumber}</span>
              </p>
            )}
            {userProfile.bio && (
              <p className="text-xs text-stone-600 mt-1 max-w-xl">{userProfile.bio}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 shrink-0 w-full md:w-auto">
          {onOpenAdmin && (
            <Button
              variant={isAdmin ? 'secondary' : 'outline'}
              size="sm"
              onClick={onOpenAdmin}
              className={`flex items-center justify-center gap-1.5 shrink-0 font-bold ${
                isAdmin ? 'bg-stone-900 text-amber-400 hover:bg-stone-800 border-stone-900' : 'text-stone-700'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{isAdmin ? 'Open Admin Dashboard' : 'Admin Access'}</span>
            </Button>
          )}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setActiveTab('profile')}
            className="flex items-center justify-center gap-1.5 shrink-0 font-bold shadow-sm"
          >
            <UserCog className="w-4 h-4" />
            <span>Edit Profile / Settings</span>
          </Button>
        </div>
      </div>

      {/* Tabs (wrap on mobile so Profile Settings is always visible without horizontal scrolling) */}
      <div className="flex flex-wrap border-b border-stone-200 text-xs font-semibold gap-1">
        <button
          onClick={() => setActiveTab('overview')}
          className={`py-2 px-3 sm:px-4 border-b-2 font-bold transition-colors whitespace-nowrap ${
            activeTab === 'overview'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          Overview
        </button>
        <button
          onClick={() => setActiveTab('bookings')}
          className={`py-2 px-3 sm:px-4 border-b-2 font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'bookings'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <span>{isPerformer ? 'Enquiries Received' : 'My Bookings'}</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-800 font-bold">
            {relevantBookings.length}
          </span>
        </button>

        {role === 'creator' && (
          <button
            onClick={() => setActiveTab('creator_earnings')}
            className={`py-2 px-3 sm:px-4 border-b-2 font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === 'creator_earnings'
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <span>Monetization</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-bold">
              Pool
            </span>
          </button>
        )}

        <button
          onClick={() => setActiveTab('profile')}
          className={`py-2 px-3 sm:px-4 border-b-2 font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'profile'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-stone-500 hover:text-stone-800'
          }`}
        >
          <UserCog className="w-3.5 h-3.5" />
          <span>Profile Settings</span>
        </button>
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Key Metrics based on Role */}
          {role === 'artist' && myArtist && (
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

          {['kirtan_team', 'danda', 'krushnaguru'].includes(role) && myTeam && (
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

          {role === 'creator' && myCreator && (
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
                <span className="text-lg font-extrabold text-emerald-600">Subject to eligibility</span>
              </div>
              <div className="p-4 bg-white rounded-2xl border border-stone-200 text-center">
                <span className="text-[11px] text-stone-500 block">Status</span>
                <span className="text-xs font-bold text-amber-700 block mt-1">
                  {myCreator.monetizationStatus}
                </span>
              </div>
            </div>
          )}

          {/* Saved Profile Summary Card */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-stone-900">Your Profile Details</h3>
                <p className="text-xs text-stone-500">
                  Update your name, contact phone, photo link, Odisha location, bio, and {role.replace('_', ' ')} details.
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setActiveTab('profile')}
                className="flex items-center justify-center gap-1.5 shrink-0 w-full sm:w-auto"
              >
                <UserCog className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                <span className="text-[10px] uppercase tracking-wide text-stone-400 font-bold block">Display Name</span>
                <span className="font-semibold text-stone-900 mt-0.5 block">{userProfile.displayName}</span>
              </div>
              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                <span className="text-[10px] uppercase tracking-wide text-stone-400 font-bold block">Phone Number</span>
                <span className="font-semibold text-stone-900 mt-0.5 block">
                  {userProfile.phoneNumber || 'Not added yet'}
                </span>
              </div>
              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                <span className="text-[10px] uppercase tracking-wide text-stone-400 font-bold block">District & Town</span>
                <span className="font-semibold text-stone-900 mt-0.5 block">
                  {userProfile.districtName
                    ? `${userProfile.town ? `${userProfile.town}, ` : ''}${userProfile.districtName}`
                    : 'Not set'}
                </span>
              </div>
              {role === 'organizer' && (
                <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                  <span className="text-[10px] uppercase tracking-wide text-stone-400 font-bold block">Organization / Samiti</span>
                  <span className="font-semibold text-stone-900 mt-0.5 block">
                    {userProfile.organizerName || 'Not added yet'}
                  </span>
                </div>
              )}
              {isGroupRole && (
                <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                  <span className="text-[10px] uppercase tracking-wide text-stone-400 font-bold block">Group / Troupe Name</span>
                  <span className="font-semibold text-stone-900 mt-0.5 block">
                    {userProfile.groupName || 'Not added yet'}
                  </span>
                </div>
              )}
              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                <span className="text-[10px] uppercase tracking-wide text-stone-400 font-bold block">
                  {role === 'fan' ? 'Cultural Interests' : role === 'organizer' ? 'Event Focus' : role === 'creator' ? 'Content Focus' : 'Specialization'}
                </span>
                <span className="font-semibold text-stone-900 mt-0.5 block">
                  {userProfile.specialization || 'Not added yet'}
                </span>
              </div>
              {showsExperience && (
                <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/80">
                  <span className="text-[10px] uppercase tracking-wide text-stone-400 font-bold block">Experience</span>
                  <span className="font-semibold text-stone-900 mt-0.5 block">
                    {userProfile.experience || 'Not added yet'}
                  </span>
                </div>
              )}
            </div>

            {userProfile.youtubeUrl && (
              <a
                href={userProfile.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 hover:underline break-all"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>{userProfile.youtubeUrl}</span>
              </a>
            )}
          </div>

          {((role === 'artist' && !myArtist) ||
            (isGroupRole && !myTeam) ||
            (role === 'creator' && !myCreator)) && (
            <div className="p-5 bg-amber-50/70 rounded-2xl border border-amber-200 text-xs text-amber-900">
              <p className="font-bold">No linked {role.replace('_', ' ')} profile yet</p>
              <p className="text-amber-800/90 mt-1">
                Your user account is saved in Firestore. Public directory profile linking for artists, teams, and creators will be connected in the next phase.
              </p>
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

      {/* PROFILE SETTINGS TAB */}
      {activeTab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-xs space-y-5 max-w-2xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-4">
            <div>
              <h3 className="font-bold text-base text-stone-900">Edit Profile & Settings</h3>
              <p className="text-xs text-stone-500 mt-0.5">
                Changes save directly to your account in Cloud Firestore. Role, verification, and account status are protected.
              </p>
            </div>
            <span className="self-start sm:self-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
              {role.replace('_', ' ').toUpperCase()}
            </span>
          </div>

          {profileSuccess && (
            <div className="p-3 text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{profileSuccess}</span>
            </div>
          )}

          {profileError && (
            <div className="p-3 text-xs bg-red-50 text-red-700 border border-red-200 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{profileError}</span>
            </div>
          )}

          {/* Profile Photo Section */}
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-3">
            <div className="flex items-center gap-3">
              {hasHttpsPreviewPhoto ? (
                <img
                  src={trimmedPreviewPhoto}
                  alt="Profile preview"
                  onError={() => setPreviewAvatarFailed(true)}
                  className="w-14 h-14 rounded-2xl object-cover border border-stone-200 shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-amber-600 to-orange-500 text-white font-display font-extrabold text-xl flex items-center justify-center shrink-0">
                  {editName?.[0]?.toUpperCase() || userProfile.displayName?.[0]?.toUpperCase() || 'O'}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <label className="text-xs font-semibold text-stone-800 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                  <span>Profile Photo URL (Optional)</span>
                </label>
                <p className="text-[11px] text-stone-500 mt-0.5">
                  Paste an <code className="text-[10px]">https://</code> image link to update your profile photo. Direct file upload requires Firebase Storage setup.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                maxLength={2000}
                value={editPhotoURL}
                onChange={(e) => {
                  clearProfileFeedback();
                  setPreviewAvatarFailed(false);
                  setEditPhotoURL(e.target.value);
                }}
                placeholder="https://example.com/your-photo.jpg"
                className="flex-1 text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-amber-500/20"
              />
              {editPhotoURL && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    clearProfileFeedback();
                    setPreviewAvatarFailed(false);
                    setEditPhotoURL('');
                  }}
                  className="flex items-center justify-center gap-1 text-rose-600 border-rose-200 hover:bg-rose-50 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove</span>
                </Button>
              )}
            </div>
            {trimmedPreviewPhoto && !trimmedPreviewPhoto.startsWith('https://') && (
              <p className="text-[11px] text-rose-600">
                Please enter a secure URL starting with https://
              </p>
            )}
            {trimmedPreviewPhoto.startsWith('https://') && previewAvatarFailed && (
              <p className="text-[11px] text-amber-700">
                Could not preview this image link. Please check that the URL points directly to a public image.
              </p>
            )}
          </div>

          {/* Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Display Name *
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={editName}
                onChange={(e) => {
                  clearProfileFeedback();
                  setEditName(e.target.value);
                }}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                maxLength={30}
                value={editPhone}
                onChange={(e) => {
                  clearProfileFeedback();
                  setEditPhone(e.target.value);
                }}
                placeholder="+91 98765 43210"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          {/* Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                District (All 30 Districts of Odisha)
              </label>
              <select
                value={editDistrictId}
                onChange={(e) => handleDistrictSelect(e.target.value)}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-amber-500/20"
              >
                {ODISHA_DISTRICTS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Town / City
              </label>
              <select
                value={editTowns.includes(editTown) ? editTown : editTowns[0] || ''}
                onChange={(e) => {
                  clearProfileFeedback();
                  setEditTown(e.target.value);
                }}
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-amber-500/20"
              >
                {editTowns.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Role-Specific Profile Details */}
          <div className="pt-2 border-t border-stone-100 space-y-3">
            <h4 className="text-xs font-bold text-stone-800 flex items-center gap-1.5">
              <Briefcase className="w-3.5 h-3.5 text-amber-600" />
              <span>{role.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())} Profile Details</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {role === 'organizer' && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Organization / Samiti Name
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={editOrganizerName}
                    onChange={(e) => {
                      clearProfileFeedback();
                      setEditOrganizerName(e.target.value);
                    }}
                    placeholder="e.g. Puri Heritage Samiti"
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              )}

              {isGroupRole && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Group / Troupe Name
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={editGroupName}
                    onChange={(e) => {
                      clearProfileFeedback();
                      setEditGroupName(e.target.value);
                    }}
                    placeholder="e.g. Maa Tarini Kirtan Mandali"
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              )}

              <div className={role === 'fan' ? 'sm:col-span-2' : ''}>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  {specializationLabel}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={editSpecialization}
                  onChange={(e) => {
                    clearProfileFeedback();
                    setEditSpecialization(e.target.value);
                  }}
                  placeholder={specializationPlaceholder}
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>

              {showsExperience && (
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Years of Experience (Optional)
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editExperience}
                    onChange={(e) => {
                      clearProfileFeedback();
                      setEditExperience(e.target.value);
                    }}
                    placeholder="e.g. 8 years"
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              )}

              {showsYoutube && (
                <div className={isGroupRole ? '' : 'sm:col-span-2'}>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    YouTube Channel / Performance Link (Optional)
                  </label>
                  <input
                    type="url"
                    maxLength={300}
                    value={editYoutubeUrl}
                    onChange={(e) => {
                      clearProfileFeedback();
                      setEditYoutubeUrl(e.target.value);
                    }}
                    placeholder="https://youtube.com/@yourchannel"
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Bio */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-stone-700">
                Short Bio (Optional)
              </label>
              <span className="text-[10px] text-stone-400">{editBio.length}/500</span>
            </div>
            <textarea
              rows={3}
              maxLength={500}
              value={editBio}
              onChange={(e) => {
                clearProfileFeedback();
                setEditBio(e.target.value);
              }}
              placeholder="Tell the COATC community about yourself or your cultural group..."
              className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-stone-100">
            <span className="text-[11px] text-stone-400 break-all">
              Email: {userProfile.email} • Role: {role.replace('_', ' ')}
            </span>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={profileSaving}
              className="w-full sm:w-auto font-bold shadow-sm"
            >
              {profileSaving ? 'Saving...' : 'Save Profile Changes'}
            </Button>
          </div>
        </form>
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
