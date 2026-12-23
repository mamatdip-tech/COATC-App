import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  ArtistProfile,
  TeamProfile,
  CreatorProfile,
  VideoContent,
  COATCEvent,
  BookingEnquiry,
  Review,
  FollowRecord,
  InteractionRecord,
  NotificationRecord,
  ReportRecord,
  PlatformMonetizationConfig,
  PayoutRequest,
  CreatorSupportTransaction,
  BookingStatus,
} from '../types';
import {
  INITIAL_ARTISTS,
  INITIAL_TEAMS,
  INITIAL_CREATORS,
  INITIAL_VIDEOS,
  INITIAL_EVENTS,
  INITIAL_REVIEWS,
} from '../data/mockData';
import { INITIAL_CATEGORIES } from '../config/categories';
import { ODISHA_DISTRICTS, OdishaDistrict } from '../config/districts';
import { auth, db } from '../services/firebase';
import { doc, setDoc } from 'firebase/firestore';
import {
  createArtistInFirestore,
  createTeamInFirestore,
  fetchFirestoreArtists,
  fetchFirestoreCreators,
  fetchFirestoreTeams,
} from '../services/adminService';

function mergeById<T extends { id: string }>(remote: T[], local: T[]): T[] {
  const seen = new Set(remote.map((item) => item.id));
  return [...remote, ...local.filter((item) => !seen.has(item.id))];
}

interface AppContextType {
  artists: ArtistProfile[];
  teams: TeamProfile[];
  creators: CreatorProfile[];
  videos: VideoContent[];
  events: COATCEvent[];
  bookings: BookingEnquiry[];
  reviews: Review[];
  followers: FollowRecord[];
  interactions: InteractionRecord[];
  categories: string[];
  districts: OdishaDistrict[];
  notifications: NotificationRecord[];
  reports: ReportRecord[];
  monetizationConfig: PlatformMonetizationConfig;
  payoutRequests: PayoutRequest[];
  supportTransactions: CreatorSupportTransaction[];
  // Actions
  toggleFollow: (targetId: string, targetType: 'team' | 'artist' | 'creator', userId: string) => void;
  isFollowing: (targetId: string, userId: string) => boolean;
  toggleLike: (videoId: string, userId: string) => void;
  isLiked: (videoId: string, userId: string) => boolean;
  toggleSave: (videoId: string, userId: string) => void;
  isSaved: (videoId: string, userId: string) => boolean;
  recordVideoWatch: (videoId: string, watchSeconds: number, userId?: string) => void;
  submitBooking: (booking: Omit<BookingEnquiry, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => Promise<string>;
  updateBookingStatus: (bookingId: string, status: BookingStatus, responseNote?: string) => void;
  submitReview: (review: Omit<Review, 'id' | 'createdAt' | 'status'>) => Promise<void>;
  createArtist: (artist: Omit<ArtistProfile, 'id' | 'createdAt' | 'updatedAt' | 'followersCount'>) => void;
  createTeam: (team: Omit<TeamProfile, 'id' | 'createdAt' | 'updatedAt' | 'rating' | 'reviewCount' | 'followersCount'>) => void;
  createCreatorProfile: (creator: Omit<CreatorProfile, 'id' | 'createdAt' | 'updatedAt' | 'followersCount' | 'totalVideos' | 'totalViews' | 'qualifiedViews' | 'watchTimeHours' | 'isMonetizationEligible' | 'monetizationStatus'>) => void;
  addVideo: (video: Omit<VideoContent, 'id' | 'createdAt' | 'updatedAt' | 'viewsCount' | 'uniqueViewersCount' | 'qualifiedViewsCount' | 'totalWatchSeconds' | 'likesCount' | 'sharesCount' | 'savesCount'>) => void;
  createEvent: (event: Omit<COATCEvent, 'id' | 'createdAt' | 'updatedAt'>) => void;
  submitReport: (report: Omit<ReportRecord, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => Promise<void>;
  markNotificationRead: (notifId: string) => void;
  updateMonetizationConfig: (config: Partial<PlatformMonetizationConfig>) => void;
  toggleTeamVerification: (teamId: string) => void;
  toggleArtistVerification: (artistId: string) => void;
  toggleCreatorVerification: (creatorId: string) => void;
  toggleCreatorMonetization: (creatorId: string) => void;
  requestPayout: (creatorId: string, creatorName: string, amount: number, method: 'UPI' | 'Bank Transfer', upiId?: string) => Promise<void>;
  processPayout: (payoutId: string, status: 'Processed' | 'Rejected', reason?: string) => void;
  supportCreator: (creatorId: string, creatorName: string, fanId: string, fanName: string, amount: number, message?: string) => Promise<void>;
  addCategory: (categoryName: string) => void;
  removeCategory: (categoryName: string) => void;
  refreshDirectoryFromFirestore: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [artists, setArtists] = useState<ArtistProfile[]>(() => {
    const s = localStorage.getItem('coatc_artists');
    return s ? JSON.parse(s) : INITIAL_ARTISTS;
  });

  const [teams, setTeams] = useState<TeamProfile[]>(() => {
    const s = localStorage.getItem('coatc_teams');
    return s ? JSON.parse(s) : INITIAL_TEAMS;
  });

  const [creators, setCreators] = useState<CreatorProfile[]>(() => {
    const s = localStorage.getItem('coatc_creators');
    return s ? JSON.parse(s) : INITIAL_CREATORS;
  });

  const [videos, setVideos] = useState<VideoContent[]>(() => {
    const s = localStorage.getItem('coatc_videos');
    return s ? JSON.parse(s) : INITIAL_VIDEOS;
  });

  const [events, setEvents] = useState<COATCEvent[]>(() => {
    const s = localStorage.getItem('coatc_events');
    return s ? JSON.parse(s) : INITIAL_EVENTS;
  });

  const [reviews, setReviews] = useState<Review[]>(() => {
    const s = localStorage.getItem('coatc_reviews');
    return s ? JSON.parse(s) : INITIAL_REVIEWS;
  });

  const [bookings, setBookings] = useState<BookingEnquiry[]>(() => {
    const s = localStorage.getItem('coatc_bookings');
    return s
      ? JSON.parse(s)
      : [
          {
            id: 'book-seed-1',
            requesterId: 'usr-fan-1',
            requesterName: 'Ramesh Senapati',
            requesterEmail: 'ramesh@gmail.com',
            requesterPhone: '+91 94371 00223',
            targetType: 'team',
            targetId: 'team-1',
            targetName: 'Sri Jagannath Sankirtan Mandala',
            eventType: 'Jagannath Rath Yatra Mela',
            eventDate: '2026-07-02',
            eventTime: '04:00 PM',
            eventDistrict: 'Khordha',
            eventTown: 'Bhubaneswar',
            eventLocation: 'Bhubaneswar Old Town',
            expectedAudienceSize: '2,000+ devotees',
            budget: '₹15,000 - ₹20,000',
            message:
              'Requesting Biswanath Dash ji and team for evening divine sankirtan at our society temple.',
            status: 'Pending',
            isDemo: true,
            createdAt: new Date('2025-03-01').toISOString(),
            updatedAt: new Date('2025-03-01').toISOString(),
            teamId: 'team-1',
            teamName: 'Sri Jagannath Sankirtan Mandala',
          },
        ];
  });

  const [followers, setFollowers] = useState<FollowRecord[]>(() => {
    const s = localStorage.getItem('coatc_followers');
    return s ? JSON.parse(s) : [];
  });

  const [interactions, setInteractions] = useState<InteractionRecord[]>(() => {
    const s = localStorage.getItem('coatc_interactions');
    return s ? JSON.parse(s) : [];
  });

  const [categories, setCategories] = useState<string[]>(() => {
    const s = localStorage.getItem('coatc_categories');
    return s ? JSON.parse(s) : INITIAL_CATEGORIES;
  });

  const [notifications, setNotifications] = useState<NotificationRecord[]>(() => {
    const s = localStorage.getItem('coatc_notifications');
    return s
      ? JSON.parse(s)
      : [
          {
            id: 'notif-seed-1',
            recipientId: 'demo-owner-1',
            type: 'booking_new',
            title: 'New Booking Enquiry Received',
            message: 'Ramesh Senapati sent an enquiry for Jagannath Rath Yatra Mela on 2026-07-02.',
            relatedId: 'book-seed-1',
            isRead: false,
            createdAt: new Date().toISOString(),
          },
        ];
  });

  const [reports, setReports] = useState<ReportRecord[]>(() => {
    const s = localStorage.getItem('coatc_reports');
    return s ? JSON.parse(s) : [];
  });

  const [monetizationConfig, setMonetizationConfig] = useState<PlatformMonetizationConfig>(() => {
    const s = localStorage.getItem('coatc_monetization_cfg');
    return s
      ? JSON.parse(s)
      : {
          creatorRewardPoolPercent: 55,
          totalPlatformRevenueDemo: 250000,
          creatorPoolDemo: 137500,
          minimumPayoutThreshold: 500,
          isMonetizationEnabled: true,
          minQualifiedWatchSeconds: 30,
          platformFeePercent: 10,
        };
  });

  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>(() => {
    const s = localStorage.getItem('coatc_payout_requests');
    return s ? JSON.parse(s) : [];
  });

  const [supportTransactions, setSupportTransactions] = useState<CreatorSupportTransaction[]>(() => {
    const s = localStorage.getItem('coatc_support_txns');
    return s ? JSON.parse(s) : [];
  });

  // Sync state to LocalStorage
  useEffect(() => {
    localStorage.setItem('coatc_artists', JSON.stringify(artists));
  }, [artists]);
  useEffect(() => {
    localStorage.setItem('coatc_teams', JSON.stringify(teams));
  }, [teams]);
  useEffect(() => {
    localStorage.setItem('coatc_creators', JSON.stringify(creators));
  }, [creators]);
  useEffect(() => {
    localStorage.setItem('coatc_videos', JSON.stringify(videos));
  }, [videos]);
  useEffect(() => {
    localStorage.setItem('coatc_events', JSON.stringify(events));
  }, [events]);
  useEffect(() => {
    localStorage.setItem('coatc_reviews', JSON.stringify(reviews));
  }, [reviews]);
  useEffect(() => {
    localStorage.setItem('coatc_bookings', JSON.stringify(bookings));
  }, [bookings]);
  useEffect(() => {
    localStorage.setItem('coatc_followers', JSON.stringify(followers));
  }, [followers]);
  useEffect(() => {
    localStorage.setItem('coatc_interactions', JSON.stringify(interactions));
  }, [interactions]);
  useEffect(() => {
    localStorage.setItem('coatc_categories', JSON.stringify(categories));
  }, [categories]);
  useEffect(() => {
    localStorage.setItem('coatc_notifications', JSON.stringify(notifications));
  }, [notifications]);
  useEffect(() => {
    localStorage.setItem('coatc_reports', JSON.stringify(reports));
  }, [reports]);
  useEffect(() => {
    localStorage.setItem('coatc_monetization_cfg', JSON.stringify(monetizationConfig));
  }, [monetizationConfig]);
  useEffect(() => {
    localStorage.setItem('coatc_payout_requests', JSON.stringify(payoutRequests));
  }, [payoutRequests]);
  useEffect(() => {
    localStorage.setItem('coatc_support_txns', JSON.stringify(supportTransactions));
  }, [supportTransactions]);

  // Read-only merge of real Firestore directory records so approvalStatus/isVerified stay authoritative
  const refreshDirectoryFromFirestore = React.useCallback(async () => {
    const [artistsRes, teamsRes, creatorsRes] = await Promise.allSettled([
      fetchFirestoreArtists(),
      fetchFirestoreTeams(),
      fetchFirestoreCreators(),
    ]);
    if (artistsRes.status === 'fulfilled' && artistsRes.value.length > 0) {
      setArtists((prev) => mergeById(artistsRes.value, prev));
    }
    if (teamsRes.status === 'fulfilled' && teamsRes.value.length > 0) {
      setTeams((prev) => mergeById(teamsRes.value, prev));
    }
    if (creatorsRes.status === 'fulfilled' && creatorsRes.value.length > 0) {
      setCreators((prev) => mergeById(creatorsRes.value, prev));
    }
  }, []);

  useEffect(() => {
    void refreshDirectoryFromFirestore();
  }, [refreshDirectoryFromFirestore]);

  // FOLLOW ACTIONS
  const toggleFollow = (targetId: string, targetType: 'team' | 'artist' | 'creator', userId: string) => {
    const existing = followers.find((f) => f.targetId === targetId && (f.followerId === userId || f.userId === userId));
    if (existing) {
      setFollowers((prev) => prev.filter((f) => f.id !== existing.id));
      if (targetType === 'artist') {
        setArtists((prev) =>
          prev.map((a) => (a.id === targetId ? { ...a, followersCount: Math.max(0, a.followersCount - 1) } : a))
        );
      } else if (targetType === 'team') {
        setTeams((prev) =>
          prev.map((t) => (t.id === targetId ? { ...t, followersCount: Math.max(0, t.followersCount - 1) } : t))
        );
      } else {
        setCreators((prev) =>
          prev.map((c) => (c.id === targetId ? { ...c, followersCount: Math.max(0, c.followersCount - 1) } : c))
        );
      }
    } else {
      const newFollow: FollowRecord = {
        id: `fol-${Date.now()}`,
        followerId: userId,
        userId,
        targetId,
        targetType,
        createdAt: new Date().toISOString(),
      };
      setFollowers((prev) => [...prev, newFollow]);
      if (targetType === 'artist') {
        setArtists((prev) => prev.map((a) => (a.id === targetId ? { ...a, followersCount: a.followersCount + 1 } : a)));
      } else if (targetType === 'team') {
        setTeams((prev) => prev.map((t) => (t.id === targetId ? { ...t, followersCount: t.followersCount + 1 } : t)));
      } else {
        setCreators((prev) => prev.map((c) => (c.id === targetId ? { ...c, followersCount: c.followersCount + 1 } : c)));
      }
    }
  };

  const isFollowing = (targetId: string, userId: string) => {
    return followers.some((f) => f.targetId === targetId && (f.followerId === userId || f.userId === userId));
  };

  // LIKE ACTIONS
  const toggleLike = (videoId: string, userId: string) => {
    const existing = interactions.find((i) => i.videoId === videoId && i.userId === userId && i.type === 'like');
    if (existing) {
      setInteractions((prev) => prev.filter((i) => i.id !== existing.id));
      setVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, likesCount: Math.max(0, v.likesCount - 1) } : v))
      );
    } else {
      const newInt: InteractionRecord = {
        id: `like-${Date.now()}`,
        userId,
        videoId,
        type: 'like',
        createdAt: new Date().toISOString(),
      };
      setInteractions((prev) => [...prev, newInt]);
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, likesCount: v.likesCount + 1 } : v)));
    }
  };

  const isLiked = (videoId: string, userId: string) => {
    return interactions.some((i) => i.videoId === videoId && i.userId === userId && i.type === 'like');
  };

  // SAVE ACTIONS
  const toggleSave = (videoId: string, userId: string) => {
    const existing = interactions.find((i) => i.videoId === videoId && i.userId === userId && i.type === 'save');
    if (existing) {
      setInteractions((prev) => prev.filter((i) => i.id !== existing.id));
      setVideos((prev) =>
        prev.map((v) => (v.id === videoId ? { ...v, savesCount: Math.max(0, v.savesCount - 1) } : v))
      );
    } else {
      const newInt: InteractionRecord = {
        id: `save-${Date.now()}`,
        userId,
        videoId,
        type: 'save',
        createdAt: new Date().toISOString(),
      };
      setInteractions((prev) => [...prev, newInt]);
      setVideos((prev) => prev.map((v) => (v.id === videoId ? { ...v, savesCount: v.savesCount + 1 } : v)));
    }
  };

  const isSaved = (videoId: string, userId: string) => {
    return interactions.some((i) => i.videoId === videoId && i.userId === userId && i.type === 'save');
  };

  // RECORD WATCH
  const recordVideoWatch = (videoId: string, watchSeconds: number) => {
    const isQualified = watchSeconds >= monetizationConfig.minQualifiedWatchSeconds;
    setVideos((prev) =>
      prev.map((v) => {
        if (v.id === videoId) {
          return {
            ...v,
            viewsCount: v.viewsCount + 1,
            qualifiedViewsCount: isQualified ? v.qualifiedViewsCount + 1 : v.qualifiedViewsCount,
            totalWatchSeconds: v.totalWatchSeconds + watchSeconds,
          };
        }
        return v;
      })
    );
  };

  // BOOKING
  const submitBooking = async (
    bookingData: Omit<BookingEnquiry, 'id' | 'createdAt' | 'updatedAt' | 'status'>
  ): Promise<string> => {
    const newId = `book-${Date.now()}`;
    const newBooking: BookingEnquiry = {
      ...bookingData,
      id: newId,
      status: 'Pending',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      teamId: bookingData.targetType === 'team' ? bookingData.targetId : undefined,
      teamName: bookingData.targetName,
      userId: bookingData.requesterId,
      userName: bookingData.requesterName,
      userEmail: bookingData.requesterEmail,
      userPhone: bookingData.requesterPhone,
      budgetRange: bookingData.budget,
      expectedAudience: bookingData.expectedAudienceSize,
    };

    setBookings((prev) => [newBooking, ...prev]);

    // Send notification to recipient target
    const targetOwnerId =
      bookingData.targetType === 'artist'
        ? artists.find((a) => a.id === bookingData.targetId)?.ownerId || 'demo-artist-1'
        : teams.find((t) => t.id === bookingData.targetId)?.ownerId || 'demo-owner-1';

    const notif: NotificationRecord = {
      id: `notif-${Date.now()}`,
      recipientId: targetOwnerId,
      type: 'booking_new',
      title: 'New Booking Enquiry Received',
      message: `${bookingData.requesterName} sent an enquiry for "${bookingData.eventType}" on ${bookingData.eventDate}.`,
      relatedId: newId,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [notif, ...prev]);

    try {
      await setDoc(doc(db, 'bookings', newId), newBooking);
    } catch (e) {
      console.warn('Booking stored in local state:', e);
    }

    return newId;
  };

  const updateBookingStatus = (bookingId: string, status: BookingStatus, responseNote?: string) => {
    setBookings((prev) =>
      prev.map((b) => {
        if (b.id === bookingId) {
          const updated = {
            ...b,
            status,
            responseNote: responseNote || b.responseNote,
            respondedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          return updated;
        }
        return b;
      })
    );
  };

  // REVIEWS
  const submitReview = async (reviewData: Omit<Review, 'id' | 'createdAt' | 'status'>) => {
    const newId = `rev-${Date.now()}`;
    const newRev: Review = {
      ...reviewData,
      id: newId,
      status: 'approved',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      teamId: reviewData.targetId,
      userId: reviewData.reviewerId,
      userName: reviewData.reviewerName,
      userPhoto: reviewData.reviewerPhoto,
    };

    setReviews((prev) => [newRev, ...prev]);

    // Update target rating
    if (reviewData.targetType === 'team') {
      setTeams((prev) =>
        prev.map((t) => {
          if (t.id === reviewData.targetId) {
            const nextCount = t.reviewCount + 1;
            const nextRating = Number(((t.rating * t.reviewCount + reviewData.rating) / nextCount).toFixed(1));
            return { ...t, rating: nextRating, reviewCount: nextCount };
          }
          return t;
        })
      );
    }
  };

  // ENTITY CREATION
  const createArtist = (artistData: Omit<ArtistProfile, 'id' | 'createdAt' | 'updatedAt' | 'followersCount'>) => {
    const newId = `art-${Date.now()}`;
    const newArt: ArtistProfile = {
      ...artistData,
      id: newId,
      isVerified: false,
      approvalStatus: 'pending',
      followersCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setArtists((prev) => [newArt, ...prev]);

    if (auth.currentUser) {
      const { isVerified: _v, approvalStatus: _s, ...safeArtist } = artistData;
      void createArtistInFirestore({
        ...safeArtist,
        ownerId: auth.currentUser.uid,
        isDemo: false,
      })
        .then((saved) => {
          setArtists((prev) => prev.map((a) => (a.id === newId ? saved : a)));
        })
        .catch((err) => {
          console.warn('Could not persist artist application to Firestore:', err);
        });
    }
  };

  const createTeam = (
    teamData: Omit<TeamProfile, 'id' | 'createdAt' | 'updatedAt' | 'rating' | 'reviewCount' | 'followersCount'>
  ) => {
    const newId = `team-${Date.now()}`;
    const newTeam: TeamProfile = {
      ...teamData,
      id: newId,
      isVerified: false,
      approvalStatus: 'pending',
      rating: 5.0,
      reviewCount: 0,
      followersCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      location: teamData.town || teamData.districtName,
      district: teamData.districtName,
    };
    setTeams((prev) => [newTeam, ...prev]);

    if (auth.currentUser) {
      const { isVerified: _v, approvalStatus: _s, ...safeTeam } = teamData;
      void createTeamInFirestore({
        ...safeTeam,
        ownerId: auth.currentUser.uid,
        location: teamData.town || teamData.districtName,
        district: teamData.districtName,
        isDemo: false,
      })
        .then((saved) => {
          setTeams((prev) => prev.map((t) => (t.id === newId ? saved : t)));
        })
        .catch((err) => {
          console.warn('Could not persist team application to Firestore:', err);
        });
    }
  };

  const createCreatorProfile = (
    creatorData: Omit<
      CreatorProfile,
      | 'id'
      | 'createdAt'
      | 'updatedAt'
      | 'followersCount'
      | 'totalVideos'
      | 'totalViews'
      | 'qualifiedViews'
      | 'watchTimeHours'
      | 'isMonetizationEligible'
      | 'monetizationStatus'
    >
  ) => {
    const newId = `creator-${Date.now()}`;
    const newCreator: CreatorProfile = {
      ...creatorData,
      id: newId,
      followersCount: 0,
      totalVideos: 0,
      totalViews: 0,
      qualifiedViews: 0,
      watchTimeHours: 0,
      isMonetizationEligible: false,
      monetizationStatus: 'under_review',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setCreators((prev) => [newCreator, ...prev]);
  };

  const addVideo = (
    videoData: Omit<
      VideoContent,
      | 'id'
      | 'createdAt'
      | 'updatedAt'
      | 'viewsCount'
      | 'uniqueViewersCount'
      | 'qualifiedViewsCount'
      | 'totalWatchSeconds'
      | 'likesCount'
      | 'sharesCount'
      | 'savesCount'
    >
  ) => {
    const newId = `vid-${Date.now()}`;
    const newVid: VideoContent = {
      ...videoData,
      id: newId,
      viewsCount: 0,
      uniqueViewersCount: 0,
      qualifiedViewsCount: 0,
      totalWatchSeconds: 0,
      likesCount: 0,
      sharesCount: 0,
      savesCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setVideos((prev) => [newVid, ...prev]);
    setCreators((prev) =>
      prev.map((c) => (c.id === videoData.creatorId ? { ...c, totalVideos: c.totalVideos + 1 } : c))
    );
  };

  const createEvent = (eventData: Omit<COATCEvent, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newId = `ev-${Date.now()}`;
    const newEv: COATCEvent = {
      ...eventData,
      id: newId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      location: eventData.town,
      district: eventData.districtName,
    };
    setEvents((prev) => [newEv, ...prev]);
  };

  const submitReport = async (reportData: Omit<ReportRecord, 'id' | 'createdAt' | 'updatedAt' | 'status'>) => {
    const newReport: ReportRecord = {
      ...reportData,
      id: `rep-${Date.now()}`,
      status: 'Reported',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setReports((prev) => [newReport, ...prev]);
  };

  const markNotificationRead = (notifId: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n)));
  };

  const updateMonetizationConfig = (config: Partial<PlatformMonetizationConfig>) => {
    setMonetizationConfig((prev) => ({ ...prev, ...config }));
  };

  const toggleTeamVerification = (teamId: string) => {
    setTeams((prev) =>
      prev.map((t) => {
        if (t.id !== teamId) return t;
        const nextVerified = !t.isVerified;
        return { ...t, isVerified: nextVerified, approvalStatus: nextVerified ? 'approved' : 'pending' };
      })
    );
  };

  const toggleArtistVerification = (artistId: string) => {
    setArtists((prev) =>
      prev.map((a) => {
        if (a.id !== artistId) return a;
        const nextVerified = !a.isVerified;
        return { ...a, isVerified: nextVerified, approvalStatus: nextVerified ? 'approved' : 'pending' };
      })
    );
  };

  const toggleCreatorVerification = (creatorId: string) => {
    setCreators((prev) =>
      prev.map((c) => {
        if (c.id !== creatorId) return c;
        const nextVerified = !c.isVerified;
        return { ...c, isVerified: nextVerified, approvalStatus: nextVerified ? 'approved' : 'pending' };
      })
    );
  };

  const toggleCreatorMonetization = (creatorId: string) => {
    setCreators((prev) =>
      prev.map((c) => {
        if (c.id === creatorId) {
          const nextStatus = c.monetizationStatus === 'eligible' ? 'not_eligible' : 'eligible';
          return {
            ...c,
            isMonetizationEligible: nextStatus === 'eligible',
            monetizationStatus: nextStatus,
          };
        }
        return c;
      })
    );
  };

  const requestPayout = async (
    creatorId: string,
    creatorName: string,
    amount: number,
    method: 'UPI' | 'Bank Transfer',
    upiId?: string
  ) => {
    const newReq: PayoutRequest = {
      id: `payout-${Date.now()}`,
      creatorId,
      creatorName,
      amount,
      status: 'Requested',
      paymentMethod: method,
      upiId,
      requestedAt: new Date().toISOString(),
    };
    setPayoutRequests((prev) => [newReq, ...prev]);
  };

  const processPayout = (payoutId: string, status: 'Processed' | 'Rejected', reason?: string) => {
    setPayoutRequests((prev) =>
      prev.map((p) =>
        p.id === payoutId
          ? {
              ...p,
              status,
              processedAt: new Date().toISOString(),
              failureReason: reason,
            }
          : p
      )
    );
  };

  const supportCreator = async (
    creatorId: string,
    creatorName: string,
    fanId: string,
    fanName: string,
    amount: number,
    message?: string
  ) => {
    const txn: CreatorSupportTransaction = {
      id: `supp-${Date.now()}`,
      creatorId,
      creatorName,
      fanId,
      fanName,
      amount,
      message,
      status: 'Success',
      createdAt: new Date().toISOString(),
    };
    setSupportTransactions((prev) => [txn, ...prev]);
  };

  const addCategory = (categoryName: string) => {
    if (!categories.includes(categoryName)) {
      setCategories((prev) => [...prev, categoryName]);
    }
  };

  const removeCategory = (categoryName: string) => {
    setCategories((prev) => prev.filter((c) => c !== categoryName));
  };

  return (
    <AppContext.Provider
      value={{
        artists,
        teams,
        creators,
        videos,
        events,
        bookings,
        reviews,
        followers,
        interactions,
        categories,
        districts: ODISHA_DISTRICTS,
        notifications,
        reports,
        monetizationConfig,
        payoutRequests,
        supportTransactions,
        toggleFollow,
        isFollowing,
        toggleLike,
        isLiked,
        toggleSave,
        isSaved,
        recordVideoWatch,
        submitBooking,
        updateBookingStatus,
        submitReview,
        createArtist,
        createTeam,
        createCreatorProfile,
        addVideo,
        createEvent,
        submitReport,
        markNotificationRead,
        updateMonetizationConfig,
        toggleTeamVerification,
        toggleArtistVerification,
        toggleCreatorVerification,
        toggleCreatorMonetization,
        requestPayout,
        processPayout,
        supportCreator,
        addCategory,
        removeCategory,
        refreshDirectoryFromFirestore,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
