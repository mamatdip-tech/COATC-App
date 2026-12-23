import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AdminRecord,
  ApprovalStatus,
  ArtistProfile,
  AuditLogEntry,
  CreatorProfile,
  TeamProfile,
  UserProfile,
} from '../types';

function toISOStringSafe(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    typeof value === 'object' &&
    value !== null &&
    'toDate' in value &&
    typeof (value as { toDate?: unknown }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function toOptionalISO(value: unknown): string | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return toISOStringSafe(value);
}

/**
 * Single source of truth for displaying a Verified badge across COATC:
 * ONLY approved records with `isVerified === true` may appear as Verified.
 */
export function isRecordEffectivelyVerified(record?: {
  isVerified?: boolean;
  approvalStatus?: ApprovalStatus;
} | null): boolean {
  if (!record) return false;
  if (record.isVerified !== true) return false;
  if (record.approvalStatus === 'pending' || record.approvalStatus === 'rejected') {
    return false;
  }
  return true;
}

export function getEffectiveApprovalStatus(record: {
  isVerified?: boolean;
  approvalStatus?: ApprovalStatus;
}): ApprovalStatus {
  if (
    record.approvalStatus === 'approved' ||
    record.approvalStatus === 'rejected' ||
    record.approvalStatus === 'pending'
  ) {
    return record.approvalStatus;
  }
  return record.isVerified ? 'approved' : 'pending';
}

function normalizeArtistDoc(id: string, raw: Record<string, unknown>): ArtistProfile {
  const isVerified = raw.isVerified === true;
  const approvalStatus: ApprovalStatus =
    raw.approvalStatus === 'approved' || raw.approvalStatus === 'rejected' || raw.approvalStatus === 'pending'
      ? raw.approvalStatus
      : isVerified
      ? 'approved'
      : 'pending';

  return {
    id,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    name: typeof raw.name === 'string' && raw.name ? raw.name : 'Unnamed Artist',
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : '',
    coverURL: typeof raw.coverURL === 'string' ? raw.coverURL : undefined,
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    districtId: typeof raw.districtId === 'string' ? raw.districtId : '',
    districtName: typeof raw.districtName === 'string' ? raw.districtName : '',
    town: typeof raw.town === 'string' ? raw.town : '',
    categories: Array.isArray(raw.categories) ? (raw.categories as string[]) : [],
    skills: Array.isArray(raw.skills) ? (raw.skills as string[]) : [],
    experience: typeof raw.experience === 'string' ? raw.experience : '',
    gallery: Array.isArray(raw.gallery) ? (raw.gallery as string[]) : [],
    videos: Array.isArray(raw.videos) ? (raw.videos as string[]) : [],
    socialLinks:
      typeof raw.socialLinks === 'object' && raw.socialLinks !== null
        ? (raw.socialLinks as ArtistProfile['socialLinks'])
        : undefined,
    followersCount: typeof raw.followersCount === 'number' ? raw.followersCount : 0,
    isVerified: isVerified && approvalStatus === 'approved',
    approvalStatus,
    rejectionReason: typeof raw.rejectionReason === 'string' ? raw.rejectionReason : undefined,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : undefined,
    reviewedAt: toOptionalISO(raw.reviewedAt),
    verifiedAt: toOptionalISO(raw.verifiedAt),
    phoneNumber: typeof raw.phoneNumber === 'string' ? raw.phoneNumber : undefined,
    startingPrice: typeof raw.startingPrice === 'number' ? raw.startingPrice : 0,
    isAvailableForBooking: raw.isAvailableForBooking !== false,
    isDemo: raw.isDemo === true ? true : undefined,
    createdAt: toISOStringSafe(raw.createdAt),
    updatedAt: toISOStringSafe(raw.updatedAt),
  };
}

function normalizeTeamDoc(id: string, raw: Record<string, unknown>): TeamProfile {
  const isVerified = raw.isVerified === true;
  const approvalStatus: ApprovalStatus =
    raw.approvalStatus === 'approved' || raw.approvalStatus === 'rejected' || raw.approvalStatus === 'pending'
      ? raw.approvalStatus
      : isVerified
      ? 'approved'
      : 'pending';

  return {
    id,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : '',
    name: typeof raw.name === 'string' && raw.name ? raw.name : 'Unnamed Team',
    teamType: (typeof raw.teamType === 'string' ? raw.teamType : 'cultural') as TeamProfile['teamType'],
    tagline: typeof raw.tagline === 'string' ? raw.tagline : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    districtId: typeof raw.districtId === 'string' ? raw.districtId : '',
    districtName: typeof raw.districtName === 'string' ? raw.districtName : '',
    town: typeof raw.town === 'string' ? raw.town : '',
    address: typeof raw.address === 'string' ? raw.address : undefined,
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : '',
    coverURL: typeof raw.coverURL === 'string' ? raw.coverURL : undefined,
    isVerified: isVerified && approvalStatus === 'approved',
    approvalStatus,
    rejectionReason: typeof raw.rejectionReason === 'string' ? raw.rejectionReason : undefined,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : undefined,
    reviewedAt: toOptionalISO(raw.reviewedAt),
    verifiedAt: toOptionalISO(raw.verifiedAt),
    phoneNumber: typeof raw.phoneNumber === 'string' ? raw.phoneNumber : undefined,
    rating: typeof raw.rating === 'number' ? raw.rating : 5.0,
    reviewCount: typeof raw.reviewCount === 'number' ? raw.reviewCount : 0,
    followersCount: typeof raw.followersCount === 'number' ? raw.followersCount : 0,
    categories: Array.isArray(raw.categories) ? (raw.categories as string[]) : [],
    startingPrice: typeof raw.startingPrice === 'number' ? raw.startingPrice : 0,
    membersCount: typeof raw.membersCount === 'number' ? raw.membersCount : 1,
    leadSinger: typeof raw.leadSinger === 'string' ? raw.leadSinger : '',
    leadRole: typeof raw.leadRole === 'string' ? raw.leadRole : undefined,
    mridangaPlayer: typeof raw.mridangaPlayer === 'string' ? raw.mridangaPlayer : undefined,
    kartalPlayer: typeof raw.kartalPlayer === 'string' ? raw.kartalPlayer : undefined,
    membersList: Array.isArray(raw.membersList) ? (raw.membersList as string[]) : undefined,
    gallery: Array.isArray(raw.gallery) ? (raw.gallery as string[]) : [],
    featuredVideoUrl: typeof raw.featuredVideoUrl === 'string' ? raw.featuredVideoUrl : undefined,
    videos: Array.isArray(raw.videos) ? (raw.videos as string[]) : undefined,
    socialLinks:
      typeof raw.socialLinks === 'object' && raw.socialLinks !== null
        ? (raw.socialLinks as TeamProfile['socialLinks'])
        : undefined,
    isAvailableForBooking: raw.isAvailableForBooking !== false,
    accountStatus: raw.accountStatus === 'suspended' ? 'suspended' : 'active',
    isDemo: raw.isDemo === true ? true : undefined,
    createdAt: toISOStringSafe(raw.createdAt),
    updatedAt: toISOStringSafe(raw.updatedAt),
    location: typeof raw.location === 'string' ? raw.location : undefined,
    district: typeof raw.district === 'string' ? raw.district : undefined,
  };
}

function normalizeCreatorDoc(id: string, raw: Record<string, unknown>): CreatorProfile {
  const isVerified = raw.isVerified === true;
  const approvalStatus: ApprovalStatus =
    raw.approvalStatus === 'approved' || raw.approvalStatus === 'rejected' || raw.approvalStatus === 'pending'
      ? raw.approvalStatus
      : isVerified
      ? 'approved'
      : 'pending';

  return {
    id,
    userId: typeof raw.userId === 'string' ? raw.userId : '',
    name: typeof raw.name === 'string' && raw.name ? raw.name : 'Unnamed Creator',
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : '',
    bannerURL: typeof raw.bannerURL === 'string' ? raw.bannerURL : undefined,
    bio: typeof raw.bio === 'string' ? raw.bio : '',
    districtId: typeof raw.districtId === 'string' ? raw.districtId : '',
    districtName: typeof raw.districtName === 'string' ? raw.districtName : '',
    town: typeof raw.town === 'string' ? raw.town : undefined,
    location: typeof raw.location === 'string' ? raw.location : '',
    isVerified: isVerified && approvalStatus === 'approved',
    approvalStatus,
    rejectionReason: typeof raw.rejectionReason === 'string' ? raw.rejectionReason : undefined,
    reviewedBy: typeof raw.reviewedBy === 'string' ? raw.reviewedBy : undefined,
    reviewedAt: toOptionalISO(raw.reviewedAt),
    verifiedAt: toOptionalISO(raw.verifiedAt),
    followersCount: typeof raw.followersCount === 'number' ? raw.followersCount : 0,
    totalVideos: typeof raw.totalVideos === 'number' ? raw.totalVideos : 0,
    totalViews: typeof raw.totalViews === 'number' ? raw.totalViews : 0,
    qualifiedViews: typeof raw.qualifiedViews === 'number' ? raw.qualifiedViews : 0,
    watchTimeHours: typeof raw.watchTimeHours === 'number' ? raw.watchTimeHours : 0,
    youtubeChannelUrl: typeof raw.youtubeChannelUrl === 'string' ? raw.youtubeChannelUrl : undefined,
    youtubeChannelName: typeof raw.youtubeChannelName === 'string' ? raw.youtubeChannelName : undefined,
    instagramUrl: typeof raw.instagramUrl === 'string' ? raw.instagramUrl : undefined,
    isMonetizationEligible: raw.isMonetizationEligible === true,
    monetizationStatus:
      raw.monetizationStatus === 'eligible' ||
      raw.monetizationStatus === 'under_review' ||
      raw.monetizationStatus === 'not_eligible' ||
      raw.monetizationStatus === 'suspended'
        ? raw.monetizationStatus
        : 'not_eligible',
    isDemo: raw.isDemo === true ? true : undefined,
    createdAt: toISOStringSafe(raw.createdAt),
    updatedAt: toISOStringSafe(raw.updatedAt),
  };
}

function sortNewest<T extends { createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function writeAdminAuditLog(entry: {
  actorId: string;
  actorEmail?: string;
  action: string;
  targetType: AuditLogEntry['targetType'];
  targetId: string;
  targetName?: string;
  details?: string;
}): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      id: logId,
      actorId: entry.actorId,
      actorEmail: (entry.actorEmail || '').slice(0, 200),
      action: entry.action.slice(0, 100),
      targetType: entry.targetType,
      targetId: entry.targetId.slice(0, 128),
      targetName: (entry.targetName || '').slice(0, 120),
      details: (entry.details || '').slice(0, 500),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not write audit log entry:', err);
  }
}

async function notifyApplicantSafe(params: {
  recipientId: string;
  title: string;
  message: string;
  relatedId: string;
}): Promise<void> {
  if (!params.recipientId) return;
  const notifId = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  try {
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientId: params.recipientId,
      type: 'admin_verification',
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 400),
      relatedId: params.relatedId,
      isRead: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not send verification notification:', err);
  }
}

async function syncUserVerifiedStatusSafe(userId: string, isVerified: boolean): Promise<void> {
  if (!userId) return;
  try {
    const ref = doc(db, 'users', userId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return;
    await updateDoc(ref, {
      isVerified,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Could not sync users.isVerified:', err);
  }
}

export async function fetchFirestoreArtists(): Promise<ArtistProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'artists'), limit(200)));
    return sortNewest(snap.docs.map((d) => normalizeArtistDoc(d.id, d.data() as Record<string, unknown>)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'artists');
  }
}

export async function fetchFirestoreTeams(): Promise<TeamProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'teams'), limit(200)));
    return sortNewest(snap.docs.map((d) => normalizeTeamDoc(d.id, d.data() as Record<string, unknown>)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'teams');
  }
}

export async function fetchFirestoreCreators(): Promise<CreatorProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'creators'), limit(200)));
    return sortNewest(snap.docs.map((d) => normalizeCreatorDoc(d.id, d.data() as Record<string, unknown>)));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'creators');
  }
}

export async function fetchAdminRegistry(): Promise<AdminRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(100)));
    return snap.docs.map((d) => {
      const raw = d.data() as Record<string, unknown>;
      const normalizedRole = typeof raw.role === 'string' ? raw.role.trim().toLowerCase() : '';
      const normalizedStatus = typeof raw.status === 'string' ? raw.status.trim().toLowerCase() : 'active';
      return {
        uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : d.id,
        email: typeof raw.email === 'string' ? raw.email.trim() : '',
        displayName: typeof raw.displayName === 'string' ? raw.displayName : undefined,
        role: normalizedRole === 'super_admin' ? 'super_admin' : 'admin',
        status: normalizedStatus === 'active' ? 'active' : 'revoked',
        addedBy: typeof raw.addedBy === 'string' ? raw.addedBy : undefined,
        createdAt: toISOStringSafe(raw.createdAt),
        updatedAt: toOptionalISO(raw.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'admins');
  }
}

export async function fetchUsersForAdmin(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(150)));
    return sortNewest(
      snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        const primaryRole = (raw.primaryRole || raw.role || 'fan') as UserProfile['primaryRole'];
        return {
          id: typeof raw.id === 'string' ? raw.id : d.id,
          email: typeof raw.email === 'string' ? raw.email : '',
          displayName: typeof raw.displayName === 'string' ? raw.displayName : 'COATC Member',
          photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : undefined,
          phoneNumber: typeof raw.phoneNumber === 'string' ? raw.phoneNumber : undefined,
          primaryRole,
          roles: Array.isArray(raw.roles) ? (raw.roles as UserProfile['roles']) : [primaryRole],
          districtId: typeof raw.districtId === 'string' ? raw.districtId : '',
          districtName: typeof raw.districtName === 'string' ? raw.districtName : '',
          town: typeof raw.town === 'string' ? raw.town : '',
          bio: typeof raw.bio === 'string' ? raw.bio : undefined,
          onboardingCompleted: Boolean(raw.onboardingCompleted),
          isVerified: raw.isVerified === true,
          accountStatus: raw.accountStatus === 'suspended' ? 'suspended' : 'active',
          createdAt: toISOStringSafe(raw.createdAt),
          updatedAt: toISOStringSafe(raw.updatedAt),
        };
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function fetchAuditLogsForAdmin(): Promise<AuditLogEntry[]> {
  try {
    const snap = await getDocs(query(collection(db, 'auditLogs'), limit(100)));
    return sortNewest(
      snap.docs.map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          actorId: typeof raw.actorId === 'string' ? raw.actorId : '',
          actorEmail: typeof raw.actorEmail === 'string' ? raw.actorEmail : undefined,
          action: typeof raw.action === 'string' ? raw.action : 'action',
          targetType: (raw.targetType as AuditLogEntry['targetType']) || 'artist',
          targetId: typeof raw.targetId === 'string' ? raw.targetId : '',
          targetName: typeof raw.targetName === 'string' ? raw.targetName : undefined,
          details: typeof raw.details === 'string' ? raw.details : undefined,
          createdAt: toISOStringSafe(raw.createdAt),
        };
      })
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

export async function addOrUpdateAdminModerator(params: {
  actorUid: string;
  actorEmail?: string;
  targetUid: string;
  email: string;
  displayName?: string;
  status: 'active' | 'revoked';
  isExisting: boolean;
}): Promise<void> {
  const cleanUid = params.targetUid.trim();
  const cleanEmail = params.email.trim().toLowerCase();
  if (!cleanUid || !/^[a-zA-Z0-9_-]+$/.test(cleanUid)) {
    throw new Error('Please enter a valid Firebase Authentication UID.');
  }
  if (cleanUid === params.actorUid) {
    throw new Error('Super Admin cannot modify or revoke their own admin record here.');
  }
  if (!params.isExisting && (!cleanEmail || !cleanEmail.includes('@'))) {
    throw new Error('Please enter a valid email address for this admin moderator.');
  }
  if (!params.isExisting && cleanEmail === 'ddibyacharan@gmail.com') {
    throw new Error('The owner email is reserved for the Super Admin account.');
  }

  const ref = doc(db, 'admins', cleanUid);
  try {
    if (params.isExisting) {
      await updateDoc(ref, {
        status: params.status,
        ...(params.displayName ? { displayName: params.displayName.trim().slice(0, 120) } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        uid: cleanUid,
        email: cleanEmail.slice(0, 200),
        displayName: (params.displayName || '').trim().slice(0, 120),
        role: 'admin',
        status: params.status,
        addedBy: params.actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, params.isExisting ? OperationType.UPDATE : OperationType.CREATE, `admins/${cleanUid}`);
  }

  await writeAdminAuditLog({
    actorId: params.actorUid,
    actorEmail: params.actorEmail,
    action: params.status === 'active' ? 'admin_granted' : 'admin_revoked',
    targetType: 'admin',
    targetId: cleanUid,
    targetName: params.displayName || cleanEmail,
    details: `Moderator role set to "${params.status}".`,
  });
}

export async function reviewArtistApplication(params: {
  artist: ArtistProfile;
  action: 'approve' | 'reject' | 'revoke';
  adminUid: string;
  adminEmail?: string;
  rejectionReason?: string;
}): Promise<void> {
  const approvalStatus: ApprovalStatus =
    params.action === 'approve' ? 'approved' : params.action === 'reject' ? 'rejected' : 'pending';
  const isVerified = params.action === 'approve';
  const reason = (params.rejectionReason || '').trim().slice(0, 400);

  const updates: Record<string, unknown> = {
    approvalStatus,
    isVerified,
    reviewedBy: params.adminUid,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    rejectionReason: params.action === 'reject' ? reason : '',
  };
  if (params.action === 'approve') {
    updates.verifiedAt = serverTimestamp();
  }

  try {
    await updateDoc(doc(db, 'artists', params.artist.id), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `artists/${params.artist.id}`);
  }

  if (params.artist.ownerId) {
    await syncUserVerifiedStatusSafe(params.artist.ownerId, isVerified);
    await notifyApplicantSafe({
      recipientId: params.artist.ownerId,
      title:
        params.action === 'approve'
          ? 'Artist Profile Approved & Verified'
          : params.action === 'reject'
          ? 'Artist Application Not Approved'
          : 'Artist Verification Revoked',
      message:
        params.action === 'approve'
          ? `Your artist profile "${params.artist.name}" has been verified by COATC Admin.`
          : params.action === 'reject'
          ? `Your artist application "${params.artist.name}" was rejected.${reason ? ` Reason: ${reason}` : ''}`
          : `Verification for "${params.artist.name}" has been moved back to pending review.`,
      relatedId: params.artist.id,
    });
  }

  await writeAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: `artist_${params.action}`,
    targetType: 'artist',
    targetId: params.artist.id,
    targetName: params.artist.name,
    details: reason || `Artist application marked as ${approvalStatus}.`,
  });
}

export async function reviewTeamApplication(params: {
  team: TeamProfile;
  action: 'approve' | 'reject' | 'revoke';
  adminUid: string;
  adminEmail?: string;
  rejectionReason?: string;
}): Promise<void> {
  const approvalStatus: ApprovalStatus =
    params.action === 'approve' ? 'approved' : params.action === 'reject' ? 'rejected' : 'pending';
  const isVerified = params.action === 'approve';
  const reason = (params.rejectionReason || '').trim().slice(0, 400);

  const updates: Record<string, unknown> = {
    approvalStatus,
    isVerified,
    reviewedBy: params.adminUid,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    rejectionReason: params.action === 'reject' ? reason : '',
  };
  if (params.action === 'approve') {
    updates.verifiedAt = serverTimestamp();
  }

  try {
    await updateDoc(doc(db, 'teams', params.team.id), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `teams/${params.team.id}`);
  }

  if (params.team.ownerId) {
    await syncUserVerifiedStatusSafe(params.team.ownerId, isVerified);
    await notifyApplicantSafe({
      recipientId: params.team.ownerId,
      title:
        params.action === 'approve'
          ? 'Team Profile Approved & Verified'
          : params.action === 'reject'
          ? 'Team Application Not Approved'
          : 'Team Verification Revoked',
      message:
        params.action === 'approve'
          ? `Your performing team "${params.team.name}" has been verified by COATC Admin.`
          : params.action === 'reject'
          ? `Your team application "${params.team.name}" was rejected.${reason ? ` Reason: ${reason}` : ''}`
          : `Verification for "${params.team.name}" has been moved back to pending review.`,
      relatedId: params.team.id,
    });
  }

  await writeAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: `team_${params.action}`,
    targetType: 'team',
    targetId: params.team.id,
    targetName: params.team.name,
    details: reason || `Team application marked as ${approvalStatus}.`,
  });
}

export async function reviewCreatorApplication(params: {
  creator: CreatorProfile;
  action: 'approve' | 'reject' | 'revoke';
  adminUid: string;
  adminEmail?: string;
  rejectionReason?: string;
}): Promise<void> {
  const approvalStatus: ApprovalStatus =
    params.action === 'approve' ? 'approved' : params.action === 'reject' ? 'rejected' : 'pending';
  const isVerified = params.action === 'approve';
  const reason = (params.rejectionReason || '').trim().slice(0, 400);

  const updates: Record<string, unknown> = {
    approvalStatus,
    isVerified,
    reviewedBy: params.adminUid,
    reviewedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    rejectionReason: params.action === 'reject' ? reason : '',
  };
  if (params.action === 'approve') {
    updates.verifiedAt = serverTimestamp();
  }

  try {
    await updateDoc(doc(db, 'creators', params.creator.id), updates);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `creators/${params.creator.id}`);
  }

  await writeAdminAuditLog({
    actorId: params.adminUid,
    actorEmail: params.adminEmail,
    action: `creator_${params.action}`,
    targetType: 'creator',
    targetId: params.creator.id,
    targetName: params.creator.name,
    details: reason || `Creator verification marked as ${approvalStatus}.`,
  });
}

export async function createArtistInFirestore(
  artist: Omit<ArtistProfile, 'id' | 'createdAt' | 'updatedAt' | 'followersCount' | 'isVerified' | 'approvalStatus'>
): Promise<ArtistProfile> {
  const id = `art_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = {
    ...artist,
    id,
    followersCount: 0,
    isVerified: false,
    approvalStatus: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'artists', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `artists/${id}`);
  }
  return normalizeArtistDoc(id, {
    ...payload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

export async function createTeamInFirestore(
  team: Omit<
    TeamProfile,
    'id' | 'createdAt' | 'updatedAt' | 'rating' | 'reviewCount' | 'followersCount' | 'isVerified' | 'approvalStatus'
  >
): Promise<TeamProfile> {
  const id = `team_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const payload = {
    ...team,
    id,
    rating: 5.0,
    reviewCount: 0,
    followersCount: 0,
    isVerified: false,
    approvalStatus: 'pending' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'teams', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `teams/${id}`);
  }
  return normalizeTeamDoc(id, {
    ...payload,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}
