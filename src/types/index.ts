export type { TeamType } from '../config/categories';
import { TeamType } from '../config/categories';

export type UserRole =
  | 'fan'
  | 'artist'
  | 'kirtan_team'
  | 'danda'
  | 'krushnaguru'
  | 'creator'
  | 'organizer'
  | 'admin';

export type AdminRole = 'super_admin' | 'admin';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface AdminRecord {
  uid: string;
  email: string;
  displayName?: string;
  role: AdminRole;
  status: 'active' | 'revoked';
  addedBy?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorEmail?: string;
  action: string;
  targetType: 'artist' | 'team' | 'creator' | 'admin' | 'video' | 'report';
  targetId: string;
  targetName?: string;
  details?: string;
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  phoneNumber?: string;
  primaryRole: UserRole;
  roles: UserRole[];
  districtId: string;
  districtName: string;
  town: string;
  bio?: string;
  artistId?: string;
  teamId?: string;
  creatorId?: string;
  organizerName?: string;
  groupName?: string;
  specialization?: string;
  experience?: string;
  youtubeUrl?: string;
  onboardingCompleted: boolean;
  isVerified: boolean;
  accountStatus: 'active' | 'suspended';
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
  // Backward compatibility alias:
  role?: UserRole;
  location?: string;
}

export interface ArtistProfile {
  id: string;
  ownerId: string;
  name: string;
  photoURL: string;
  coverURL?: string;
  bio: string;
  districtId: string;
  districtName: string;
  town: string;
  categories: string[];
  skills: string[];
  experience: string;
  gallery: string[];
  videos: string[];
  socialLinks?: {
    youtube?: string;
    instagram?: string;
    facebook?: string;
  };
  followersCount: number;
  isVerified: boolean;
  approvalStatus?: ApprovalStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  verifiedAt?: string;
  phoneNumber?: string;
  startingPrice: number;
  isAvailableForBooking: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TeamProfile {
  id: string;
  ownerId: string;
  name: string;
  teamType: TeamType;
  tagline: string;
  description: string;
  districtId: string;
  districtName: string;
  town: string;
  address?: string;
  photoURL: string;
  coverURL?: string;
  isVerified: boolean;
  approvalStatus?: ApprovalStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  verifiedAt?: string;
  phoneNumber?: string;
  rating: number;
  reviewCount: number;
  followersCount: number;
  categories: string[];
  startingPrice: number; // in INR ₹
  membersCount: number;
  leadSinger: string; // Lead artist / Gayaka / Leader
  leadRole?: string;
  mridangaPlayer?: string;
  kartalPlayer?: string;
  membersList?: string[];
  gallery: string[];
  featuredVideoUrl?: string;
  videos?: string[];
  socialLinks?: {
    youtube?: string;
    instagram?: string;
    facebook?: string;
  };
  isAvailableForBooking: boolean;
  accountStatus?: 'active' | 'suspended';
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
  // Compatibility fields
  location?: string;
  district?: string;
}

// Backward compatibility alias for existing code
export type KirtanTeam = TeamProfile;

export interface CreatorProfile {
  id: string;
  userId: string;
  name: string;
  photoURL: string;
  bannerURL?: string;
  bio: string;
  districtId: string;
  districtName: string;
  town?: string;
  location: string;
  isVerified: boolean;
  approvalStatus?: ApprovalStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  verifiedAt?: string;
  followersCount: number;
  totalVideos: number;
  totalViews: number;
  qualifiedViews: number;
  watchTimeHours: number;
  youtubeChannelUrl?: string;
  youtubeChannelName?: string;
  instagramUrl?: string;
  isMonetizationEligible: boolean;
  monetizationStatus: 'eligible' | 'under_review' | 'not_eligible' | 'suspended';
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VideoSourceType = 'youtube' | 'original';
export type VideoVisibility = 'public' | 'private';
export type VideoModerationStatus = 'pending' | 'approved' | 'rejected' | 'removed';

export interface VideoContent {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorPhotoURL?: string;
  ownerId?: string;
  ownerName?: string;
  title: string;
  description: string;
  sourceType: VideoSourceType;
  videoUrl: string;
  youtubeVideoId?: string;
  thumbnailUrl: string;
  storagePath?: string;
  thumbnailStoragePath?: string;
  fileSize?: number;
  districtId?: string;
  district?: string;
  town?: string;
  visibility?: VideoVisibility;
  status?: VideoModerationStatus;
  category: string;
  durationSeconds: number;
  viewsCount: number;
  uniqueViewersCount: number;
  qualifiedViewsCount: number;
  totalWatchSeconds: number;
  likesCount: number;
  sharesCount: number;
  savesCount: number;
  isMonetizable: boolean;
  isFlaggedForReview?: boolean;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface COATCEvent {
  id: string;
  organizerId: string;
  organizerName: string;
  title: string;
  description: string;
  teamOrArtistType?: 'team' | 'artist';
  teamOrArtistId?: string;
  teamOrArtistName?: string;
  category: string;
  eventDate: string; // ISO date YYYY-MM-DD
  eventTime: string; // e.g. "06:00 PM"
  venue: string;
  districtId: string;
  districtName: string;
  town: string;
  address?: string;
  imageURL: string;
  expectedAudience: number;
  isFreeEntry: boolean;
  ticketPrice?: number;
  status: 'upcoming' | 'ongoing' | 'completed' | 'cancelled';
  contactPhone?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
  // Backward compatibility
  kirtanTeamId?: string;
  kirtanTeamName?: string;
  kirtanTeamPhoto?: string;
  location?: string;
  district?: string;
}

// Backward compatibility alias
export type KirtanEvent = COATCEvent;

export type BookingStatus =
  | 'Pending'
  | 'Contacted'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected';

export interface BookingEnquiry {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  targetType: 'team' | 'artist';
  targetId: string;
  targetName: string;
  eventType: string;
  eventDate: string;
  eventTime: string;
  eventDistrict: string;
  eventTown: string;
  eventLocation: string;
  expectedAudienceSize: string;
  budget: string;
  message: string;
  status: BookingStatus;
  respondedAt?: string;
  responseNote?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
  // Compatibility
  teamId?: string;
  teamName?: string;
  userId?: string;
  userName?: string;
  userEmail?: string;
  userPhone?: string;
  budgetRange?: string;
  expectedAudience?: string;
}

export interface Review {
  id: string;
  bookingId?: string;
  reviewerId: string;
  reviewerName: string;
  reviewerPhoto?: string;
  targetType: 'team' | 'artist';
  targetId: string;
  rating: number; // 1 to 5
  comment: string;
  status: 'approved' | 'pending' | 'flagged';
  eventType?: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt?: string;
  // Compatibility
  teamId?: string;
  userId?: string;
  userName?: string;
  userPhoto?: string;
}

export interface FollowRecord {
  id: string;
  followerId: string;
  targetId: string; // teamId, artistId, or creatorId
  targetType: 'team' | 'artist' | 'creator';
  createdAt: string;
  updatedAt?: string;
  // Compatibility
  userId?: string;
}

export interface InteractionRecord {
  id: string;
  userId: string;
  videoId: string;
  type: 'like' | 'save' | 'share';
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientId: string;
  type:
    | 'booking_new'
    | 'booking_response'
    | 'booking_status'
    | 'new_follower'
    | 'new_event'
    | 'review'
    | 'admin_verification'
    | 'reward';
  title: string;
  message: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reporterEmail?: string;
  targetId: string;
  targetType: 'video' | 'team' | 'artist' | 'creator' | 'user';
  reason: 'copyright' | 'inappropriate' | 'fraud' | 'spam' | 'other';
  details: string;
  status: 'Reported' | 'Under Review' | 'Approved' | 'Restricted' | 'Removed';
  createdAt: string;
  updatedAt: string;
}

// Monetization Architecture Models
export interface CreatorEarningsState {
  creatorId: string;
  currentPeriod: string;
  estimatedEarnings: number; // in INR ₹
  qualifiedViews: number;
  watchTimeHours: number;
  engagementScore: number;
  pendingBalance: number;
  paidBalance: number;
  lastCalculatedAt: string;
}

export interface PayoutRequest {
  id: string;
  creatorId: string;
  creatorName: string;
  amount: number;
  status: 'Requested' | 'Under Review' | 'Processed' | 'Rejected';
  paymentMethod: 'UPI' | 'Bank Transfer';
  upiId?: string;
  requestedAt: string;
  processedAt?: string;
  failureReason?: string;
}

export interface CreatorSupportTransaction {
  id: string;
  creatorId: string;
  creatorName: string;
  fanId: string;
  fanName: string;
  amount: number; // ₹11, ₹21, ₹51, ₹101, custom
  message?: string;
  status: 'Pending' | 'Success' | 'Failed';
  createdAt: string;
}

export interface PlatformMonetizationConfig {
  creatorRewardPoolPercent: number; // e.g. 50%
  totalPlatformRevenueDemo: number;
  creatorPoolDemo: number;
  minimumPayoutThreshold: number; // e.g. ₹500
  isMonetizationEnabled: boolean;
  minQualifiedWatchSeconds: number; // e.g. 30 seconds
  platformFeePercent: number; // 10%
}
