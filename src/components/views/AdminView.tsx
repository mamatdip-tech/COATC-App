import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  ShieldAlert,
  ShieldCheck,
  Users,
  Film,
  CheckCircle,
  XCircle,
  Clock,
  Trash2,
  Plus,
  Pencil,
  Eye,
  Copy,
  Check,
  RefreshCw,
  Search,
  UserPlus,
  FileText,
  MapPin,
  Phone,
  Award,
  Sparkles,
} from 'lucide-react';
import { Badge, Button } from '../common/UIComponents';
import { Modal } from '../common/Modal';
import { VideoUploadModal } from '../modals/VideoUploadModal';
import { ODISHA_DISTRICTS } from '../../config/districts';
import {
  AdminRecord,
  ApprovalStatus,
  ArtistProfile,
  AuditLogEntry,
  CreatorProfile,
  ReportRecord,
  TeamProfile,
  UserProfile,
  VideoContent,
  VideoModerationStatus,
} from '../../types';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  deleteVideoRecord,
  fetchAllVideosForAdminPage,
  fetchReportsForAdmin,
  moderateVideoStatus,
  updateReportStatus,
} from '../../services/videoService';
import {
  addOrUpdateAdminModerator,
  fetchAdminRegistry,
  fetchAuditLogsForAdmin,
  fetchFirestoreArtists,
  fetchFirestoreCreators,
  fetchFirestoreTeams,
  fetchUsersForAdmin,
  getEffectiveApprovalStatus,
  isRecordEffectivelyVerified,
  reviewArtistApplication,
  reviewCreatorApplication,
  reviewTeamApplication,
} from '../../services/adminService';
import { formatUploadDate } from '../../config/media';
import { getFriendlyFirestoreError } from '../../services/firebase';
import firebaseConfig from '../../../firebase-applet-config.json';

type AdminTab =
  | 'artist_approvals'
  | 'team_approvals'
  | 'videos'
  | 'reports'
  | 'creators'
  | 'admins_users'
  | 'audit_logs'
  | 'categories'
  | 'districts'
  | 'config'
  | 'payouts';

type ApprovalFilter = 'pending' | 'approved' | 'rejected' | 'all';

interface RejectTarget {
  type: 'artist' | 'team' | 'creator';
  id: string;
  name: string;
  record: ArtistProfile | TeamProfile | CreatorProfile;
}

const FIRESTORE_PROJECT_ID = firebaseConfig.projectId;
const FIRESTORE_DATABASE_ID = firebaseConfig.firestoreDatabaseId;

export const AdminView: React.FC = () => {
  const {
    currentUser,
    userProfile,
    isAdmin,
    isSuperAdmin,
    adminCheckMessage,
    adminCheckDiagnostic,
    loading,
    recheckAdminAccess,
  } = useAuth();
  const {
    monetizationConfig,
    updateMonetizationConfig,
    payoutRequests,
    processPayout,
    categories,
    addCategory,
    removeCategory,
    toggleCreatorMonetization,
    refreshDirectoryFromFirestore,
  } = useApp();

  const [activeTab, setActiveTab] = useState<AdminTab>('artist_approvals');

  // Unauthorized helper state
  const [uidCopied, setUidCopied] = useState<string | null>(null);
  const [rechecking, setRechecking] = useState(false);
  const [recheckMsg, setRecheckMsg] = useState<string | null>(null);

  // Firestore videos & reports state
  const [adminVideos, setAdminVideos] = useState<VideoContent[]>([]);
  const [adminLastDoc, setAdminLastDoc] =
    useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [adminHasMore, setAdminHasMore] = useState(false);
  const [adminLoadingMore, setAdminLoadingMore] = useState(false);
  const [adminReports, setAdminReports] = useState<ReportRecord[]>([]);
  const [isAdminVideoModalOpen, setIsAdminVideoModalOpen] = useState(false);
  const [editingAdminVideo, setEditingAdminVideo] = useState<VideoContent | null>(null);

  // Firestore approvals, admins, users & audit logs state
  const [fsArtists, setFsArtists] = useState<ArtistProfile[]>([]);
  const [fsTeams, setFsTeams] = useState<TeamProfile[]>([]);
  const [fsCreators, setFsCreators] = useState<CreatorProfile[]>([]);
  const [adminRegistry, setAdminRegistry] = useState<AdminRecord[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [artistFilter, setArtistFilter] = useState<ApprovalFilter>('pending');
  const [teamFilter, setTeamFilter] = useState<ApprovalFilter>('pending');
  const [artistSearch, setArtistSearch] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');

  // View & Reject modals
  const [viewingArtist, setViewingArtist] = useState<ArtistProfile | null>(null);
  const [viewingTeam, setViewingTeam] = useState<TeamProfile | null>(null);
  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // Add moderator form (Super Admin only)
  const [modUid, setModUid] = useState('');
  const [modEmail, setModEmail] = useState('');
  const [modDisplayName, setModDisplayName] = useState('');
  const [modFormBusy, setModFormBusy] = useState(false);

  // Feedback banners
  const [modLoading, setModLoading] = useState(false);
  const [modError, setModError] = useState<string | null>(null);
  const [modNotice, setModNotice] = useState<string | null>(null);

  // Monetization control form state
  const [platformFee, setPlatformFee] = useState(monetizationConfig.platformFeePercent);
  const [creatorPoolPercent, setCreatorPoolPercent] = useState(monetizationConfig.creatorRewardPoolPercent);
  const [minWatchSeconds, setMinWatchSeconds] = useState(monetizationConfig.minQualifiedWatchSeconds);
  const [minPayout, setMinPayout] = useState(monetizationConfig.minimumPayoutThreshold);
  const [totalRev, setTotalRev] = useState(monetizationConfig.totalPlatformRevenueDemo);
  const [newCatInput, setNewCatInput] = useState('');

  const handleCopyText = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setUidCopied(key);
      setTimeout(() => setUidCopied((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      setModError('Could not copy automatically. Please copy the UID manually.');
    }
  };

  const handleRecheckAccess = async () => {
    setRechecking(true);
    setRecheckMsg(null);
    try {
      const result = await recheckAdminAccess();
      if (!result.granted) {
        setRecheckMsg(
          result.message ||
            'No active admins document was found for your UID yet. Double-check the database ID, collection name ("admins"), Document ID, role ("super_admin"), and status ("active").'
        );
      }
    } catch {
      setRecheckMsg('Could not verify admin access right now. Please try again.');
    } finally {
      setRechecking(false);
    }
  };

  const loadAllAdminData = React.useCallback(async () => {
    if (!currentUser || !isAdmin) return;
    setModLoading(true);
    setModError(null);

    const results = await Promise.allSettled([
      fetchAllVideosForAdminPage({ pageSize: 40, lastDoc: null }),
      fetchReportsForAdmin(),
      fetchFirestoreArtists(),
      fetchFirestoreTeams(),
      fetchFirestoreCreators(),
      fetchAdminRegistry(),
      fetchUsersForAdmin(),
      fetchAuditLogsForAdmin(),
    ]);

    const errors: string[] = [];

    if (results[0].status === 'fulfilled') {
      setAdminVideos(results[0].value.videos);
      setAdminLastDoc(results[0].value.lastDoc);
      setAdminHasMore(results[0].value.hasMore);
    } else {
      errors.push('videos');
    }
    if (results[1].status === 'fulfilled') setAdminReports(results[1].value);
    else errors.push('reports');
    if (results[2].status === 'fulfilled') setFsArtists(results[2].value);
    else errors.push('artists');
    if (results[3].status === 'fulfilled') setFsTeams(results[3].value);
    else errors.push('teams');
    if (results[4].status === 'fulfilled') setFsCreators(results[4].value);
    else errors.push('creators');
    if (results[5].status === 'fulfilled') setAdminRegistry(results[5].value);
    else errors.push('admins');
    if (results[6].status === 'fulfilled') setUsersList(results[6].value);
    else errors.push('users');
    if (results[7].status === 'fulfilled') setAuditLogs(results[7].value);
    else errors.push('audit logs');

    if (errors.length > 0) {
      setModError(`Some admin collections could not be loaded: ${errors.join(', ')}.`);
    }
    setModLoading(false);
  }, [currentUser, isAdmin]);

  React.useEffect(() => {
    if (isAdmin && currentUser) {
      void loadAllAdminData();
    }
  }, [isAdmin, currentUser, loadAllAdminData]);

  const handleLoadMoreAdminVideos = async () => {
    if (!currentUser || !isAdmin || !adminHasMore || !adminLastDoc || adminLoadingMore) return;
    setAdminLoadingMore(true);
    setModError(null);
    try {
      const page = await fetchAllVideosForAdminPage({ pageSize: 40, lastDoc: adminLastDoc });
      setAdminVideos((prev) => {
        const seen = new Set(prev.map((v) => v.id));
        return [...prev, ...page.videos.filter((v) => !seen.has(v.id))];
      });
      setAdminLastDoc(page.lastDoc);
      setAdminHasMore(page.hasMore);
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not load more videos.'));
    } finally {
      setAdminLoadingMore(false);
    }
  };

  // KPI Counts
  const pendingArtistsCount = useMemo(
    () => fsArtists.filter((a) => getEffectiveApprovalStatus(a) === 'pending').length,
    [fsArtists]
  );
  const pendingTeamsCount = useMemo(
    () => fsTeams.filter((t) => getEffectiveApprovalStatus(t) === 'pending').length,
    [fsTeams]
  );
  const pendingVideosCount = useMemo(
    () => adminVideos.filter((v) => v.status === 'pending').length,
    [adminVideos]
  );
  const openReportsCount = useMemo(
    () => adminReports.filter((r) => r.status === 'Reported' || r.status === 'Under Review').length,
    [adminReports]
  );

  // Filtered Artists Queue
  const filteredArtists = useMemo(() => {
    const q = artistSearch.trim().toLowerCase();
    return fsArtists.filter((a) => {
      const st = getEffectiveApprovalStatus(a);
      if (artistFilter !== 'all' && st !== artistFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.districtName.toLowerCase().includes(q) ||
        a.town.toLowerCase().includes(q) ||
        a.categories.some((c) => c.toLowerCase().includes(q)) ||
        a.ownerId.toLowerCase().includes(q)
      );
    });
  }, [fsArtists, artistFilter, artistSearch]);

  // Filtered Teams Queue
  const filteredTeams = useMemo(() => {
    const q = teamSearch.trim().toLowerCase();
    return fsTeams.filter((t) => {
      const st = getEffectiveApprovalStatus(t);
      if (teamFilter !== 'all' && st !== teamFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.teamType || '').toLowerCase().includes(q) ||
        t.districtName.toLowerCase().includes(q) ||
        t.town.toLowerCase().includes(q) ||
        t.leadSinger.toLowerCase().includes(q) ||
        t.ownerId.toLowerCase().includes(q)
      );
    });
  }, [fsTeams, teamFilter, teamSearch]);

  // Filtered Users
  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return usersList;
    return usersList.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q) ||
        u.primaryRole.toLowerCase().includes(q) ||
        (u.districtName || '').toLowerCase().includes(q)
    );
  }, [usersList, userSearch]);

  // Refresh just audit logs + directory after an approval change
  const syncAfterApprovalChange = async () => {
    const [logsRes] = await Promise.allSettled([
      fetchAuditLogsForAdmin(),
      refreshDirectoryFromFirestore(),
    ]);
    if (logsRes.status === 'fulfilled') setAuditLogs(logsRes.value);
  };

  const handleArtistDecision = async (
    artist: ArtistProfile,
    action: 'approve' | 'reject' | 'revoke',
    reason?: string
  ) => {
    if (!currentUser) return;
    setActionBusyId(artist.id);
    setModError(null);
    setModNotice(null);
    try {
      await reviewArtistApplication({
        artist,
        action,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || userProfile?.email,
        rejectionReason: reason,
      });
      const nextStatus: ApprovalStatus =
        action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'pending';
      const nextVerified = action === 'approve';
      const updated: ArtistProfile = {
        ...artist,
        approvalStatus: nextStatus,
        isVerified: nextVerified,
        rejectionReason: action === 'reject' ? reason || '' : '',
        reviewedBy: currentUser.uid,
        reviewedAt: new Date().toISOString(),
        verifiedAt: action === 'approve' ? new Date().toISOString() : artist.verifiedAt,
      };
      setFsArtists((prev) => prev.map((a) => (a.id === artist.id ? updated : a)));
      setViewingArtist((prev) => (prev && prev.id === artist.id ? updated : prev));
      setModNotice(
        action === 'approve'
          ? `Artist "${artist.name}" approved and marked Verified.`
          : action === 'reject'
          ? `Artist "${artist.name}" rejected.`
          : `Verification revoked for "${artist.name}" and returned to Pending.`
      );
      await syncAfterApprovalChange();
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not update artist application.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleTeamDecision = async (
    team: TeamProfile,
    action: 'approve' | 'reject' | 'revoke',
    reason?: string
  ) => {
    if (!currentUser) return;
    setActionBusyId(team.id);
    setModError(null);
    setModNotice(null);
    try {
      await reviewTeamApplication({
        team,
        action,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || userProfile?.email,
        rejectionReason: reason,
      });
      const nextStatus: ApprovalStatus =
        action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'pending';
      const nextVerified = action === 'approve';
      const updated: TeamProfile = {
        ...team,
        approvalStatus: nextStatus,
        isVerified: nextVerified,
        rejectionReason: action === 'reject' ? reason || '' : '',
        reviewedBy: currentUser.uid,
        reviewedAt: new Date().toISOString(),
        verifiedAt: action === 'approve' ? new Date().toISOString() : team.verifiedAt,
      };
      setFsTeams((prev) => prev.map((t) => (t.id === team.id ? updated : t)));
      setViewingTeam((prev) => (prev && prev.id === team.id ? updated : prev));
      setModNotice(
        action === 'approve'
          ? `Team "${team.name}" approved and marked Verified.`
          : action === 'reject'
          ? `Team "${team.name}" rejected.`
          : `Verification revoked for "${team.name}" and returned to Pending.`
      );
      await syncAfterApprovalChange();
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not update team application.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleCreatorDecision = async (
    creator: CreatorProfile,
    action: 'approve' | 'reject' | 'revoke',
    reason?: string
  ) => {
    if (!currentUser) return;
    setActionBusyId(creator.id);
    setModError(null);
    setModNotice(null);
    try {
      await reviewCreatorApplication({
        creator,
        action,
        adminUid: currentUser.uid,
        adminEmail: currentUser.email || userProfile?.email,
        rejectionReason: reason,
      });
      const nextStatus: ApprovalStatus =
        action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'pending';
      const nextVerified = action === 'approve';
      setFsCreators((prev) =>
        prev.map((c) =>
          c.id === creator.id
            ? {
                ...c,
                approvalStatus: nextStatus,
                isVerified: nextVerified,
                rejectionReason: action === 'reject' ? reason || '' : '',
                reviewedBy: currentUser.uid,
                reviewedAt: new Date().toISOString(),
              }
            : c
        )
      );
      setModNotice(
        action === 'approve'
          ? `Creator "${creator.name}" verified.`
          : action === 'reject'
          ? `Creator "${creator.name}" rejected.`
          : `Creator "${creator.name}" returned to pending.`
      );
      await syncAfterApprovalChange();
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not update creator verification.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    const reason = rejectReason.trim();
    if (!reason) {
      setModError('Please enter a brief reason before rejecting.');
      return;
    }
    const target = rejectTarget;
    setRejectTarget(null);
    setRejectReason('');
    if (target.type === 'artist') {
      await handleArtistDecision(target.record as ArtistProfile, 'reject', reason);
    } else if (target.type === 'team') {
      await handleTeamDecision(target.record as TeamProfile, 'reject', reason);
    } else {
      await handleCreatorDecision(target.record as CreatorProfile, 'reject', reason);
    }
  };

  const handleAddModerator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !isSuperAdmin) return;
    setModFormBusy(true);
    setModError(null);
    setModNotice(null);
    try {
      await addOrUpdateAdminModerator({
        actorUid: currentUser.uid,
        actorEmail: currentUser.email || userProfile?.email,
        targetUid: modUid,
        email: modEmail,
        displayName: modDisplayName,
        status: 'active',
        isExisting: adminRegistry.some((a) => a.uid === modUid.trim()),
      });
      setModNotice(`Admin moderator access granted for UID ${modUid.trim()}.`);
      setModUid('');
      setModEmail('');
      setModDisplayName('');
      const [admins, logs] = await Promise.all([fetchAdminRegistry(), fetchAuditLogsForAdmin()]);
      setAdminRegistry(admins);
      setAuditLogs(logs);
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not add admin moderator.'));
    } finally {
      setModFormBusy(false);
    }
  };

  const handleToggleModeratorStatus = async (record: AdminRecord) => {
    if (!currentUser || !isSuperAdmin || record.role === 'super_admin') return;
    const nextStatus = record.status === 'active' ? 'revoked' : 'active';
    setActionBusyId(record.uid);
    setModError(null);
    setModNotice(null);
    try {
      await addOrUpdateAdminModerator({
        actorUid: currentUser.uid,
        actorEmail: currentUser.email || userProfile?.email,
        targetUid: record.uid,
        email: record.email,
        displayName: record.displayName,
        status: nextStatus,
        isExisting: true,
      });
      setAdminRegistry((prev) =>
        prev.map((a) => (a.uid === record.uid ? { ...a, status: nextStatus } : a))
      );
      setModNotice(`Admin moderator "${record.email || record.uid}" set to ${nextStatus}.`);
      const logs = await fetchAuditLogsForAdmin();
      setAuditLogs(logs);
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not update moderator status.'));
    } finally {
      setActionBusyId(null);
    }
  };

  const handleModerateVideo = async (videoId: string, status: VideoModerationStatus) => {
    setModError(null);
    try {
      await moderateVideoStatus(videoId, status);
      setAdminVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, status } : v)));
      setModNotice(`Video status updated to "${status}".`);
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not update video status.'));
    }
  };

  const handleDeleteVideoAdmin = async (video: VideoContent) => {
    setModError(null);
    try {
      await deleteVideoRecord(video);
      setAdminVideos((prev) => prev.filter((v) => v.id !== video.id));
      setModNotice(`Deleted video "${video.title}".`);
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not delete video.'));
    }
  };

  const handleReportStatus = async (reportId: string, status: ReportRecord['status']) => {
    setModError(null);
    try {
      await updateReportStatus(reportId, status);
      setAdminReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
      setModNotice(`Report updated to "${status}".`);
    } catch (err: unknown) {
      setModError(getFriendlyFirestoreError(err, 'Could not update report.'));
    }
  };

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
    setModNotice('Platform pool & economics parameters updated.');
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatInput.trim()) return;
    addCategory(newCatInput.trim());
    setNewCatInput('');
  };

  const renderStatusPill = (status: ApprovalStatus) => {
    if (status === 'approved') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 inline-flex items-center gap-1">
          <CheckCircle className="w-3 h-3" />
          Verified
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 inline-flex items-center gap-1">
          <XCircle className="w-3 h-3" />
          Rejected
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 inline-flex items-center gap-1">
        <Clock className="w-3 h-3" />
        Pending Review
      </span>
    );
  };

  if (loading) {
    return (
      <div className="text-center py-16 bg-white rounded-3xl border border-stone-200">
        <p className="text-sm font-medium text-stone-500">Verifying administrator access...</p>
      </div>
    );
  }

  // Strictly protected access gate with UID copy & exact Super Admin setup instructions
  if (!currentUser || !isAdmin) {
    return (
      <div className="py-10 px-5 sm:px-8 bg-white rounded-3xl border border-stone-200 shadow-xs space-y-5 max-w-2xl mx-auto">
        <div className="text-center space-y-2">
          <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto" />
          <h2 className="font-display font-bold text-xl text-stone-900">Admin Access Required</h2>
          <p className="text-xs text-stone-600 leading-relaxed max-w-lg mx-auto">
            This dashboard is protected by Firebase Security Rules. Admin privileges cannot be granted from
            public signup or browser code — your account must have an active document in the trusted{' '}
            <code className="bg-stone-100 px-1.5 py-0.5 rounded font-mono text-[11px]">admins</code> collection.
          </p>
        </div>

        {currentUser ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-2 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-bold text-stone-700">Your Signed-In Account</span>
                <span className="text-stone-500">{currentUser.email}</span>
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-xl bg-white border border-stone-200 font-mono text-[11px] text-stone-900 break-all">
                  {currentUser.uid}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleCopyText(currentUser.uid, 'gate')}
                  className="inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  {uidCopied === 'gate' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{uidCopied === 'gate' ? 'Copied!' : 'Copy UID'}</span>
                </Button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
              <p className="font-bold">Project Owner Setup — Create Initial Super Admin (One-Time)</p>
              <ol className="list-decimal list-inside space-y-1.5 text-amber-900 leading-relaxed">
                <li>
                  Open <strong>Firebase Console</strong> → project{' '}
                  <code className="bg-amber-100 px-1 rounded font-mono text-[11px]">{FIRESTORE_PROJECT_ID}</code> →{' '}
                  <strong>Firestore Database</strong>.
                </li>
                <li>
                  Select database{' '}
                  <code className="bg-amber-100 px-1 rounded font-mono text-[11px]">{FIRESTORE_DATABASE_ID}</code>.
                </li>
                <li>
                  Create or open collection{' '}
                  <code className="bg-amber-100 px-1 rounded font-mono text-[11px]">admins</code> and add a document
                  whose <strong>Document ID</strong> is your UID copied above.
                </li>
                <li>
                  Add these fields:
                  <div className="mt-1.5 p-2.5 rounded-xl bg-white/80 border border-amber-200 font-mono text-[11px] space-y-0.5 text-stone-800">
                    <div>role (string): super_admin</div>
                    <div>status (string): active</div>
                    <div>email (string, optional): {currentUser.email || 'ddibyacharan@gmail.com'}</div>
                  </div>
                </li>
              </ol>
              <div className="pt-2 flex items-center gap-2 flex-wrap">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void handleRecheckAccess()}
                  disabled={rechecking}
                  className="inline-flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${rechecking ? 'animate-spin' : ''}`} />
                  <span>{rechecking ? 'Checking...' : 'Re-check Admin Access'}</span>
                </Button>
                <span className="text-[11px] text-amber-800">
                  Your existing profile role ({userProfile?.primaryRole || 'artist'}) stays untouched.
                </span>
              </div>
              {(recheckMsg || adminCheckMessage) && (
                <p className="text-[11px] font-semibold text-rose-700 pt-1">
                  {recheckMsg || adminCheckMessage}
                </p>
              )}
            </div>

            {adminCheckDiagnostic && (
              <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-[11px] text-stone-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="font-bold text-stone-900">Live Verification Diagnostics</span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopyText(JSON.stringify(adminCheckDiagnostic, null, 2), 'diag')
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 font-semibold hover:bg-stone-100"
                  >
                    {uidCopied === 'diag' ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{uidCopied === 'diag' ? 'Copied!' : 'Copy Diagnostics'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 font-mono text-[10px] break-all">
                  <div>
                    <span className="text-stone-500">reason:</span>{' '}
                    <span className="font-bold text-rose-700">{adminCheckDiagnostic.failureReason}</span>
                  </div>
                  <div>
                    <span className="text-stone-500">readSource:</span> {adminCheckDiagnostic.readSource}
                  </div>
                  <div>
                    <span className="text-stone-500">expectedEmail:</span>{' '}
                    {adminCheckDiagnostic.expectedOwnerEmail}
                  </div>
                  <div>
                    <span className="text-stone-500">doc.email:</span>{' '}
                    {adminCheckDiagnostic.docEmailValue ?? '(n/a)'} ({adminCheckDiagnostic.emailType ?? 'n/a'})
                  </div>
                  <div>
                    <span className="text-stone-500">tokenEmail:</span>{' '}
                    {adminCheckDiagnostic.tokenEmail || '(empty)'}
                  </div>
                  <div>
                    <span className="text-stone-500">user.email:</span>{' '}
                    {adminCheckDiagnostic.authUserEmail || '(empty)'}
                  </div>
                  {adminCheckDiagnostic.failedCheck && (
                    <div className="sm:col-span-2 text-rose-700">
                      <span className="font-bold">failedCheck:</span> {adminCheckDiagnostic.failedCheck}
                    </div>
                  )}
                  <div>
                    <span className="text-stone-500">provider:</span>{' '}
                    {adminCheckDiagnostic.signInProvider || '(unknown)'}
                  </div>
                  <div>
                    <span className="text-stone-500">tokenRefreshed:</span>{' '}
                    {String(adminCheckDiagnostic.tokenRefreshed)}
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-stone-500">path:</span>{' '}
                    {adminCheckDiagnostic.fullResourcePath}
                  </div>
                  <div>
                    <span className="text-stone-500">docExists:</span>{' '}
                    {String(adminCheckDiagnostic.docExists)} (fromCache: {String(adminCheckDiagnostic.fromCache)})
                  </div>
                  <div>
                    <span className="text-stone-500">fields:</span>{' '}
                    {adminCheckDiagnostic.docFieldNames.length > 0
                      ? adminCheckDiagnostic.docFieldNames.join(', ')
                      : '(none)'}
                  </div>
                  <div>
                    <span className="text-stone-500">role:</span>{' '}
                    {adminCheckDiagnostic.roleValuePreview ?? '(n/a)'} ({adminCheckDiagnostic.roleType ?? 'n/a'})
                  </div>
                  <div>
                    <span className="text-stone-500">status:</span>{' '}
                    {adminCheckDiagnostic.statusValuePreview ?? '(n/a)'} ({adminCheckDiagnostic.statusType ?? 'n/a'})
                  </div>
                  {(adminCheckDiagnostic.rawErrorCode || adminCheckDiagnostic.rawErrorMessage) && (
                    <div className="sm:col-span-2 text-rose-700">
                      <span className="font-bold">error:</span> {adminCheckDiagnostic.rawErrorCode}{' '}
                      {adminCheckDiagnostic.rawErrorMessage}
                    </div>
                  )}
                  {adminCheckDiagnostic.restProbeStatus !== null && (
                    <div className="sm:col-span-2 text-amber-900">
                      <span className="font-bold">restProbe:</span> {adminCheckDiagnostic.restProbeStatus}{' '}
                      {adminCheckDiagnostic.restProbeSummary}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-center text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-2xl p-3">
            Please sign in first to view your Firebase Authentication UID or access Admin tools.
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Admin Header */}
      <div className="bg-stone-900 text-white p-5 sm:p-6 rounded-3xl border border-stone-800 shadow-lg flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-stone-950 uppercase inline-flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              {isSuperAdmin ? 'Super Admin' : 'Admin Moderator'}
            </span>
            <span className="text-xs text-stone-400 break-all">{currentUser.email || userProfile?.email}</span>
          </div>
          <h1 className="font-display font-extrabold text-2xl mt-1 tracking-tight text-white">
            COATC Platform Administration
          </h1>
          <p className="text-xs text-stone-400 mt-0.5">
            Review Artist & Team applications, moderate videos & reports, manage admins, and inspect audit history.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant="verified">Firestore Protected</Badge>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAllAdminData()}
            disabled={modLoading}
            className="bg-stone-800 border-stone-700 text-stone-100 hover:bg-stone-700 inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${modLoading ? 'animate-spin' : ''}`} />
            <span>{modLoading ? 'Syncing...' : 'Refresh All'}</span>
          </Button>
        </div>
      </div>

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => {
            setActiveTab('artist_approvals');
            setArtistFilter('pending');
          }}
          className="text-left p-4 bg-white rounded-2xl border border-stone-200 hover:border-amber-400 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="font-semibold">Pending Artists</span>
            <Sparkles className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display font-extrabold text-2xl text-stone-900 mt-1 tabular-nums">
            {pendingArtistsCount}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">{fsArtists.length} total in Firestore</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveTab('team_approvals');
            setTeamFilter('pending');
          }}
          className="text-left p-4 bg-white rounded-2xl border border-stone-200 hover:border-amber-400 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="font-semibold">Pending Teams</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display font-extrabold text-2xl text-stone-900 mt-1 tabular-nums">
            {pendingTeamsCount}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">{fsTeams.length} total in Firestore</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('videos')}
          className="text-left p-4 bg-white rounded-2xl border border-stone-200 hover:border-amber-400 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="font-semibold">Pending Videos</span>
            <Film className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-display font-extrabold text-2xl text-stone-900 mt-1 tabular-nums">
            {pendingVideosCount}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">{adminVideos.length} loaded from Firestore</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reports')}
          className="text-left p-4 bg-white rounded-2xl border border-stone-200 hover:border-amber-400 transition-colors shadow-xs"
        >
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span className="font-semibold">Open Reports</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <p className="font-display font-extrabold text-2xl text-stone-900 mt-1 tabular-nums">
            {openReportsCount}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">{adminReports.length} total reports</p>
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-stone-200 text-xs font-semibold overflow-x-auto pb-0.5 gap-0.5">
        {(
          [
            { id: 'artist_approvals', label: `Artist Approvals (${pendingArtistsCount})` },
            { id: 'team_approvals', label: `Team Approvals (${pendingTeamsCount})` },
            { id: 'videos', label: `Videos (${adminVideos.length})` },
            { id: 'reports', label: `Reports (${adminReports.length})` },
            { id: 'creators', label: `Creators (${fsCreators.length})` },
            { id: 'admins_users', label: `Admins & Users (${adminRegistry.length})` },
            { id: 'audit_logs', label: `Audit Log (${auditLogs.length})` },
            { id: 'categories', label: `Categories (${categories.length})` },
            { id: 'districts', label: `Districts (${ODISHA_DISTRICTS.length})` },
            { id: 'config', label: 'Pool & Economics' },
            { id: 'payouts', label: `Payouts (${payoutRequests.length})` },
          ] as { id: AdminTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`py-2 px-3 border-b-2 font-bold transition-colors whitespace-nowrap ${
              activeTab === t.id
                ? 'border-amber-600 text-amber-700'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Feedback banners */}
      {modNotice && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-center justify-between gap-2">
          <span>{modNotice}</span>
          <button type="button" onClick={() => setModNotice(null)} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}
      {modError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-xs text-red-700 flex items-center justify-between gap-2">
          <span>{modError}</span>
          <button type="button" onClick={() => setModError(null)} className="font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* ARTIST APPROVALS TAB */}
      {activeTab === 'artist_approvals' && (
        <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-stone-900">Artist Applications (Firestore)</h3>
              <p className="text-xs text-stone-500">
                Only approved artists display the Verified badge across COATC. Rejections record your reason.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={artistSearch}
                onChange={(e) => setArtistSearch(e.target.value)}
                placeholder="Search artist, district..."
                className="w-full pl-8 pr-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            {(['pending', 'approved', 'rejected', 'all'] as ApprovalFilter[]).map((f) => {
              const count =
                f === 'all'
                  ? fsArtists.length
                  : fsArtists.filter((a) => getEffectiveApprovalStatus(a) === f).length;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setArtistFilter(f)}
                  className={`px-3 py-1 rounded-full font-bold capitalize transition-colors ${
                    artistFilter === f
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {f} ({count})
                </button>
              );
            })}
          </div>

          {filteredArtists.length > 0 ? (
            <div className="space-y-3">
              {filteredArtists.map((a) => {
                const status = getEffectiveApprovalStatus(a);
                const busy = actionBusyId === a.id;
                return (
                  <div
                    key={a.id}
                    className="p-4 bg-stone-50 rounded-2xl border border-stone-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {a.photoURL ? (
                        <img
                          src={a.photoURL}
                          alt={a.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover bg-stone-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 font-bold text-base flex items-center justify-center shrink-0">
                          {a.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900 text-sm">{a.name}</span>
                          {renderStatusPill(status)}
                        </div>
                        <p className="text-stone-600">
                          {a.town ? `${a.town}, ` : ''}
                          {a.districtName || 'District not set'}
                          {a.experience ? ` • ${a.experience}` : ''}
                        </p>
                        {a.categories.length > 0 && (
                          <p className="text-[11px] text-stone-500">
                            Categories: {a.categories.join(', ')}
                          </p>
                        )}
                        {a.rejectionReason && status === 'rejected' && (
                          <p className="text-[11px] text-rose-700 font-medium">
                            Rejection reason: {a.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewingArtist(a)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-100 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      {status !== 'approved' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleArtistDecision(a, 'approve')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {busy ? 'Saving...' : 'Approve'}
                        </button>
                      )}
                      {status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setRejectTarget({ type: 'artist', id: a.id, name: a.name, record: a });
                            setRejectReason('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold hover:bg-rose-100 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      )}
                      {status === 'approved' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleArtistDecision(a, 'revoke')}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold hover:bg-amber-200 disabled:opacity-60"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 border border-dashed border-stone-200 rounded-2xl text-xs text-stone-500">
              {modLoading
                ? 'Loading artist applications from Firestore...'
                : fsArtists.length === 0
                ? 'No artist applications have been submitted to Firestore yet.'
                : `No artist applications match "${artistFilter}" filter.`}
            </div>
          )}
        </div>
      )}

      {/* TEAM APPROVALS TAB */}
      {activeTab === 'team_approvals' && (
        <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-sm text-stone-900">Team & Troupe Applications (Firestore)</h3>
              <p className="text-xs text-stone-500">
                Review Kirtan, Danda, Krushnaguru, and cultural troupe submissions before granting Verified status.
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={teamSearch}
                onChange={(e) => setTeamSearch(e.target.value)}
                placeholder="Search team, leader, district..."
                className="w-full pl-8 pr-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap text-xs">
            {(['pending', 'approved', 'rejected', 'all'] as ApprovalFilter[]).map((f) => {
              const count =
                f === 'all'
                  ? fsTeams.length
                  : fsTeams.filter((t) => getEffectiveApprovalStatus(t) === f).length;
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => setTeamFilter(f)}
                  className={`px-3 py-1 rounded-full font-bold capitalize transition-colors ${
                    teamFilter === f
                      ? 'bg-stone-900 text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {f} ({count})
                </button>
              );
            })}
          </div>

          {filteredTeams.length > 0 ? (
            <div className="space-y-3">
              {filteredTeams.map((t) => {
                const status = getEffectiveApprovalStatus(t);
                const busy = actionBusyId === t.id;
                return (
                  <div
                    key={t.id}
                    className="p-4 bg-stone-50 rounded-2xl border border-stone-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {t.photoURL ? (
                        <img
                          src={t.photoURL}
                          alt={t.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover bg-stone-200 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 font-bold text-base flex items-center justify-center shrink-0">
                          {t.name.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-stone-900 text-sm">{t.name}</span>
                          <span className="px-2 py-0.5 rounded bg-stone-200 text-stone-700 text-[10px] font-semibold capitalize">
                            {t.teamType || 'cultural'}
                          </span>
                          {renderStatusPill(status)}
                        </div>
                        <p className="text-stone-600">
                          Lead: {t.leadSinger || 'Not listed'} • {t.membersCount} members •{' '}
                          {t.town ? `${t.town}, ` : ''}
                          {t.districtName || t.location}
                        </p>
                        {t.rejectionReason && status === 'rejected' && (
                          <p className="text-[11px] text-rose-700 font-medium">
                            Rejection reason: {t.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                      <button
                        type="button"
                        onClick={() => setViewingTeam(t)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-100 inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>View</span>
                      </button>
                      {status !== 'approved' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleTeamDecision(t, 'approve')}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {busy ? 'Saving...' : 'Approve'}
                        </button>
                      )}
                      {status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setRejectTarget({ type: 'team', id: t.id, name: t.name, record: t });
                            setRejectReason('');
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 font-bold hover:bg-rose-100 disabled:opacity-60"
                        >
                          Reject
                        </button>
                      )}
                      {status === 'approved' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleTeamDecision(t, 'revoke')}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold hover:bg-amber-200 disabled:opacity-60"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-8 border border-dashed border-stone-200 rounded-2xl text-xs text-stone-500">
              {modLoading
                ? 'Loading team applications from Firestore...'
                : fsTeams.length === 0
                ? 'No team applications have been submitted to Firestore yet.'
                : `No team applications match "${teamFilter}" filter.`}
            </div>
          )}
        </div>
      )}

      {/* VIDEOS MODERATION TAB */}
      {activeTab === 'videos' && (
        <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-stone-900">Video Moderation Queue (Firestore)</h3>
              <p className="text-xs text-stone-500">
                Approve pending videos to make them visible in the public feed, or reject/remove policy violations.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => void loadAllAdminData()} disabled={modLoading}>
                {modLoading ? 'Refreshing...' : 'Refresh'}
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setEditingAdminVideo(null);
                  setIsAdminVideoModalOpen(true);
                }}
                className="flex items-center gap-1 font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add YouTube Video</span>
              </Button>
            </div>
          </div>

          {adminVideos.length > 0 ? (
            <div className="space-y-3">
              {adminVideos.map((v) => (
                <div
                  key={v.id}
                  className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <img
                      src={v.thumbnailUrl}
                      alt={v.title}
                      referrerPolicy="no-referrer"
                      className="w-20 h-12 rounded-lg object-cover bg-stone-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-stone-900 truncate max-w-xs">{v.title}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                            v.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : v.status === 'pending'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {v.status}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-stone-200 text-stone-700 text-[10px] font-semibold capitalize">
                          {v.visibility}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5">
                        by {v.ownerName || v.creatorName} · {v.category} · {v.town}, {v.district} ·{' '}
                        {v.sourceType === 'youtube' ? 'YouTube' : 'External Link'} ·{' '}
                        {formatUploadDate(v.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAdminVideo(v);
                        setIsAdminVideoModalOpen(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-100 inline-flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    {v.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => void handleModerateVideo(v.id, 'approved')}
                        className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                      >
                        Approve
                      </button>
                    )}
                    {v.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => void handleModerateVideo(v.id, 'rejected')}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-100 text-amber-900 font-bold hover:bg-amber-200"
                      >
                        Reject
                      </button>
                    )}
                    {v.status !== 'removed' && (
                      <button
                        type="button"
                        onClick={() => void handleModerateVideo(v.id, 'removed')}
                        className="px-2.5 py-1.5 rounded-lg bg-stone-200 text-stone-800 font-bold hover:bg-stone-300"
                      >
                        Remove
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleDeleteVideoAdmin(v)}
                      className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
              {adminHasMore && (
                <div className="pt-2 flex justify-center">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void handleLoadMoreAdminVideos()}
                    disabled={adminLoadingMore}
                  >
                    {adminLoadingMore ? 'Loading more...' : 'Load More Videos'}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-stone-500 italic py-6 text-center">
              {modLoading ? 'Loading videos from Firestore...' : 'No videos uploaded in Firestore yet.'}
            </p>
          )}
        </div>
      )}

      {/* CREATORS TAB */}
      {activeTab === 'creators' && (
        <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-3">
          <h3 className="font-bold text-sm text-stone-900">Creator Verification & Monetization (Firestore)</h3>
          {fsCreators.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-400 font-semibold">
                    <th className="pb-2">Creator</th>
                    <th className="pb-2">District</th>
                    <th className="pb-2">Watch Hours</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Monetization</th>
                    <th className="pb-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {fsCreators.map((c) => {
                    const st = getEffectiveApprovalStatus(c);
                    return (
                      <tr key={c.id}>
                        <td className="py-2.5 font-bold text-stone-900">{c.name}</td>
                        <td className="py-2.5 text-stone-600">{c.districtName || c.location}</td>
                        <td className="py-2.5 text-stone-600">{c.watchTimeHours} hrs</td>
                        <td className="py-2.5">{renderStatusPill(st)}</td>
                        <td className="py-2.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-700">
                            {c.monetizationStatus.toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          {st !== 'approved' ? (
                            <button
                              type="button"
                              disabled={actionBusyId === c.id}
                              onClick={() => void handleCreatorDecision(c, 'approve')}
                              className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                            >
                              Approve
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={actionBusyId === c.id}
                              onClick={() => void handleCreatorDecision(c, 'revoke')}
                              className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 font-bold hover:bg-amber-200"
                            >
                              Revoke
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => toggleCreatorMonetization(c.id)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold"
                          >
                            Pool Access
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 border border-dashed border-stone-200 rounded-2xl text-xs text-stone-500">
              No creator records exist in Firestore yet.
            </div>
          )}
        </div>
      )}

      {/* ADMINS & USERS TAB */}
      {activeTab === 'admins_users' && (
        <div className="space-y-5">
          {/* Trusted Admin Registry */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-sm text-stone-900">Trusted Admin Registry</h3>
                <p className="text-xs text-stone-500">
                  Only the designated owner account can hold active Super Admin access. Only Super Admin can promote or
                  revoke regular Admin moderators.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold shrink-0">
                <span className="px-2.5 py-1 rounded-full bg-stone-900 text-amber-400">
                  Super Admins: {adminRegistry.filter((a) => a.role === 'super_admin' && a.status === 'active').length}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900">
                  Admins: {adminRegistry.filter((a) => a.role === 'admin' && a.status === 'active').length}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                  Revoked: {adminRegistry.filter((a) => a.status === 'revoked').length}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {adminRegistry.map((rec) => (
                <div
                  key={rec.uid}
                  className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-stone-900">{rec.displayName || rec.email || rec.uid}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          rec.role === 'super_admin'
                            ? 'bg-stone-900 text-amber-400'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {rec.role.replace('_', ' ')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                          rec.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 break-all">
                      {rec.email ? `${rec.email} • ` : ''}UID: <code className="font-mono">{rec.uid}</code>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleCopyText(rec.uid, `adm-${rec.uid}`)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-stone-700 font-semibold hover:bg-stone-100 inline-flex items-center gap-1"
                    >
                      {uidCopied === `adm-${rec.uid}` ? (
                        <Check className="w-3 h-3 text-emerald-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>UID</span>
                    </button>
                    {isSuperAdmin && rec.role !== 'super_admin' && (
                      <button
                        type="button"
                        disabled={actionBusyId === rec.uid}
                        onClick={() => void handleToggleModeratorStatus(rec)}
                        className={`px-2.5 py-1 rounded-lg font-bold ${
                          rec.status === 'active'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {rec.status === 'active' ? 'Revoke' : 'Re-activate'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {isSuperAdmin && (
              <form onSubmit={(e) => void handleAddModerator(e)} className="pt-4 border-t border-stone-200 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-stone-900">
                  <UserPlus className="w-4 h-4 text-amber-600" />
                  <span>Grant Admin Moderator Access (Super Admin Only)</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    required
                    value={modUid}
                    onChange={(e) => setModUid(e.target.value)}
                    placeholder="Firebase Auth UID"
                    className="text-xs p-2.5 border border-stone-200 rounded-xl outline-none font-mono"
                  />
                  <input
                    type="email"
                    required
                    value={modEmail}
                    onChange={(e) => setModEmail(e.target.value)}
                    placeholder="Moderator email"
                    className="text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
                  />
                  <input
                    type="text"
                    value={modDisplayName}
                    onChange={(e) => setModDisplayName(e.target.value)}
                    placeholder="Display name (optional)"
                    className="text-xs p-2.5 border border-stone-200 rounded-xl outline-none"
                  />
                </div>
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] text-stone-500">
                    Moderators receive role <code className="bg-stone-100 px-1 rounded">admin</code> (cannot manage other admins).
                  </span>
                  <Button type="submit" variant="primary" size="sm" disabled={modFormBusy}>
                    {modFormBusy ? 'Adding...' : 'Add Admin Moderator'}
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* Read-only Registered Users Directory */}
          <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-sm text-stone-900">Registered Users ({usersList.length})</h3>
                <p className="text-xs text-stone-500">
                  Read-only directory view. Existing profiles and roles are never altered here.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  placeholder="Search name, email, role, UID..."
                  className="w-full pl-8 pr-3 py-1.5 bg-stone-50 border border-stone-200 rounded-xl text-xs outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-400 font-semibold">
                    <th className="pb-2">User</th>
                    <th className="pb-2">Role</th>
                    <th className="pb-2">District</th>
                    <th className="pb-2">Verified</th>
                    <th className="pb-2 text-right">UID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5">
                        <div className="font-bold text-stone-900">{u.displayName}</div>
                        <div className="text-[11px] text-stone-500">{u.email}</div>
                      </td>
                      <td className="py-2.5 capitalize text-stone-700">{u.primaryRole.replace('_', ' ')}</td>
                      <td className="py-2.5 text-stone-600">{u.districtName || '—'}</td>
                      <td className="py-2.5">
                        {u.isVerified ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Verified
                          </span>
                        ) : (
                          <span className="text-[11px] text-stone-400">No</span>
                        )}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => void handleCopyText(u.id, `usr-${u.id}`)}
                          className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-[11px] font-mono text-stone-700 inline-flex items-center gap-1"
                          title={u.id}
                        >
                          {uidCopied === `usr-${u.id}` ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                          <span>{u.id.slice(0, 8)}…</span>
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

      {/* AUDIT LOG TAB */}
      {activeTab === 'audit_logs' && (
        <div className="bg-white p-5 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-stone-900">Immutable Admin Audit Log</h3>
              <p className="text-xs text-stone-500">
                Tracks approvals, rejections, revocations, and admin moderator changes. Entries cannot be modified or deleted.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadAllAdminData()} disabled={modLoading}>
              Refresh
            </Button>
          </div>

          {auditLogs.length > 0 ? (
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-2xl bg-stone-50 border border-stone-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2 py-0.5 rounded bg-stone-900 text-amber-400 text-[10px] font-bold uppercase">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                      <span className="font-bold text-stone-900">
                        {log.targetName || log.targetId}
                      </span>
                      <span className="text-stone-400 capitalize">({log.targetType})</span>
                    </div>
                    {log.details && <p className="text-stone-600">{log.details}</p>}
                    <p className="text-[11px] text-stone-500">
                      By {log.actorEmail || log.actorId}
                    </p>
                  </div>
                  <span className="text-[11px] text-stone-400 shrink-0 tabular-nums">
                    {formatUploadDate(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-xs text-stone-500 border border-dashed border-stone-200 rounded-2xl">
              <FileText className="w-8 h-8 text-stone-300 mx-auto mb-1.5" />
              <span>No admin audit events recorded yet.</span>
            </div>
          )}
        </div>
      )}

      {/* REPORTS TAB */}
      {activeTab === 'reports' && (
        <div className="bg-white p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-stone-900">Safety & Copyright Moderation Queue</h3>
              <p className="text-xs text-stone-500">
                Real Firestore community reports, copyright notices, and content review triggers.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void loadAllAdminData()} disabled={modLoading}>
              {modLoading ? 'Refreshing...' : 'Refresh'}
            </Button>
          </div>

          {adminReports.length > 0 ? (
            <div className="space-y-2.5">
              {adminReports.map((rep) => (
                <div
                  key={rep.id}
                  className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-stone-900">
                      Target: {rep.targetType} #{rep.targetId}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                      {rep.status}
                    </span>
                  </div>
                  <p className="text-stone-700 font-medium capitalize">Reason: {rep.reason}</p>
                  {rep.details && <p className="text-stone-500">{rep.details}</p>}
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {(['Under Review', 'Approved', 'Restricted', 'Removed'] as ReportRecord['status'][]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => void handleReportStatus(rep.id, st)}
                        className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-[11px] font-semibold text-stone-700"
                      >
                        Mark {st}
                      </button>
                    ))}
                  </div>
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
                className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs font-medium text-stone-800 flex items-center gap-2"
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
                          type="button"
                          onClick={() => processPayout(p.id, 'Processed')}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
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

      {/* VIEW ARTIST APPLICATION MODAL */}
      <Modal
        isOpen={!!viewingArtist}
        onClose={() => setViewingArtist(null)}
        title="Artist Application Details"
        maxWidth="lg"
      >
        {viewingArtist && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-3">
              {viewingArtist.photoURL ? (
                <img
                  src={viewingArtist.photoURL}
                  alt={viewingArtist.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border border-stone-200 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-800 font-bold text-2xl flex items-center justify-center shrink-0">
                  {viewingArtist.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-display font-bold text-base text-stone-900">{viewingArtist.name}</h4>
                  {renderStatusPill(getEffectiveApprovalStatus(viewingArtist))}
                </div>
                <p className="text-stone-600 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    {viewingArtist.town ? `${viewingArtist.town}, ` : ''}
                    {viewingArtist.districtName}
                  </span>
                </p>
                {viewingArtist.phoneNumber && (
                  <p className="text-stone-600 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>{viewingArtist.phoneNumber}</span>
                  </p>
                )}
              </div>
            </div>

            {viewingArtist.bio && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-700 block mb-1">Bio</span>
                <p className="text-stone-600 whitespace-pre-line">{viewingArtist.bio}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-700 block mb-1">Categories</span>
                <p className="text-stone-600">
                  {viewingArtist.categories.length > 0 ? viewingArtist.categories.join(', ') : 'None listed'}
                </p>
              </div>
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-700 block mb-1">Experience & Fee</span>
                <p className="text-stone-600">
                  {viewingArtist.experience || 'Not listed'} • ₹
                  {viewingArtist.startingPrice.toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {viewingArtist.ownerId && (
              <p className="text-[11px] text-stone-500">
                Owner UID: <code className="font-mono bg-stone-100 px-1 rounded">{viewingArtist.ownerId}</code>
              </p>
            )}

            {viewingArtist.rejectionReason && getEffectiveApprovalStatus(viewingArtist) === 'rejected' && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800">
                <strong>Previous rejection reason:</strong> {viewingArtist.rejectionReason}
              </div>
            )}

            <div className="pt-2 border-t border-stone-200 flex items-center justify-end gap-2 flex-wrap">
              {getEffectiveApprovalStatus(viewingArtist) !== 'approved' && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={actionBusyId === viewingArtist.id}
                  onClick={() => void handleArtistDecision(viewingArtist, 'approve')}
                >
                  Approve & Verify
                </Button>
              )}
              {getEffectiveApprovalStatus(viewingArtist) !== 'rejected' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-rose-700 border-rose-200 hover:bg-rose-50"
                  onClick={() => {
                    setRejectTarget({
                      type: 'artist',
                      id: viewingArtist.id,
                      name: viewingArtist.name,
                      record: viewingArtist,
                    });
                    setRejectReason('');
                  }}
                >
                  Reject
                </Button>
              )}
              {isRecordEffectivelyVerified(viewingArtist) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleArtistDecision(viewingArtist, 'revoke')}
                >
                  Revoke Verification
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* VIEW TEAM APPLICATION MODAL */}
      <Modal
        isOpen={!!viewingTeam}
        onClose={() => setViewingTeam(null)}
        title="Team Application Details"
        maxWidth="lg"
      >
        {viewingTeam && (
          <div className="space-y-4 text-xs">
            <div className="flex items-start gap-3">
              {viewingTeam.photoURL ? (
                <img
                  src={viewingTeam.photoURL}
                  alt={viewingTeam.name}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-2xl object-cover border border-stone-200 shrink-0"
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-800 font-bold text-2xl flex items-center justify-center shrink-0">
                  {viewingTeam.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="font-display font-bold text-base text-stone-900">{viewingTeam.name}</h4>
                  <span className="px-2 py-0.5 rounded bg-stone-200 text-stone-700 text-[10px] font-semibold capitalize">
                    {viewingTeam.teamType || 'cultural'}
                  </span>
                  {renderStatusPill(getEffectiveApprovalStatus(viewingTeam))}
                </div>
                <p className="text-stone-600 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>
                    {viewingTeam.town ? `${viewingTeam.town}, ` : ''}
                    {viewingTeam.districtName || viewingTeam.location}
                  </span>
                </p>
                {viewingTeam.phoneNumber && (
                  <p className="text-stone-600 flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span>{viewingTeam.phoneNumber}</span>
                  </p>
                )}
              </div>
            </div>

            {viewingTeam.description && (
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-700 block mb-1">Description</span>
                <p className="text-stone-600 whitespace-pre-line">{viewingTeam.description}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-700 block mb-1">Lead Performer</span>
                <p className="text-stone-600">
                  {viewingTeam.leadSinger || 'Not listed'}
                  {viewingTeam.leadRole ? ` (${viewingTeam.leadRole})` : ''}
                </p>
              </div>
              <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                <span className="font-bold text-stone-700 block mb-1">Members & Fee</span>
                <p className="text-stone-600">
                  {viewingTeam.membersCount} members • ₹{viewingTeam.startingPrice.toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {viewingTeam.ownerId && (
              <p className="text-[11px] text-stone-500">
                Owner UID: <code className="font-mono bg-stone-100 px-1 rounded">{viewingTeam.ownerId}</code>
              </p>
            )}

            {viewingTeam.rejectionReason && getEffectiveApprovalStatus(viewingTeam) === 'rejected' && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800">
                <strong>Previous rejection reason:</strong> {viewingTeam.rejectionReason}
              </div>
            )}

            <div className="pt-2 border-t border-stone-200 flex items-center justify-end gap-2 flex-wrap">
              {getEffectiveApprovalStatus(viewingTeam) !== 'approved' && (
                <Button
                  variant="primary"
                  size="sm"
                  disabled={actionBusyId === viewingTeam.id}
                  onClick={() => void handleTeamDecision(viewingTeam, 'approve')}
                >
                  Approve & Verify
                </Button>
              )}
              {getEffectiveApprovalStatus(viewingTeam) !== 'rejected' && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-rose-700 border-rose-200 hover:bg-rose-50"
                  onClick={() => {
                    setRejectTarget({
                      type: 'team',
                      id: viewingTeam.id,
                      name: viewingTeam.name,
                      record: viewingTeam,
                    });
                    setRejectReason('');
                  }}
                >
                  Reject
                </Button>
              )}
              {isRecordEffectivelyVerified(viewingTeam) && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void handleTeamDecision(viewingTeam, 'revoke')}
                >
                  Revoke Verification
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* REJECT REASON MODAL */}
      <Modal
        isOpen={!!rejectTarget}
        onClose={() => {
          setRejectTarget(null);
          setRejectReason('');
        }}
        title={rejectTarget ? `Reject ${rejectTarget.type}: ${rejectTarget.name}` : 'Reject Application'}
        maxWidth="md"
      >
        <form onSubmit={(e) => void handleConfirmReject(e)} className="space-y-4 text-xs">
          <p className="text-stone-600">
            Provide a brief reason for rejecting this application. It will be stored in Firestore and sent to the
            applicant’s notifications.
          </p>
          <textarea
            rows={3}
            required
            maxLength={400}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="e.g. Incomplete performer details or missing verification info."
            className="w-full p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-rose-500/20"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setRejectTarget(null);
                setRejectReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              className="bg-rose-600 hover:bg-rose-700"
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>

      {/* Admin Add / Edit YouTube Video Modal */}
      <VideoUploadModal
        isOpen={isAdminVideoModalOpen}
        onClose={() => {
          setIsAdminVideoModalOpen(false);
          setEditingAdminVideo(null);
        }}
        categories={categories}
        editingVideo={editingAdminVideo}
        onSaved={() => {
          void loadAllAdminData();
        }}
      />
    </div>
  );
};

export default AdminView;
