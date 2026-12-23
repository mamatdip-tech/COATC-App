import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  signInWithPopup,
  updateProfile,
  sendEmailVerification,
  sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  getFriendlyAuthError,
  isPublicSignupRole,
  OperationType,
} from '../services/firebase';
import { AdminRecord, UserProfile, UserRole } from '../types';
import { getDistrictById, getTownsForDistrict } from '../config/districts';

export interface ProfileUpdateInput {
  displayName: string;
  photoURL?: string;
  phoneNumber?: string;
  bio?: string;
  districtId: string;
  town: string;
  organizerName?: string;
  groupName?: string;
  specialization?: string;
  experience?: string;
  youtubeUrl?: string;
}

function validateSafeHttpsUrl(value: string, label: string, maxLength: number): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > maxLength) {
    throw new Error(`${label} must be ${maxLength} characters or fewer.`);
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error(`Please enter a valid HTTPS URL for ${label}.`);
  }
  if (parsed.protocol !== 'https:') {
    throw new Error(`${label} must start with https://`);
  }
  return trimmed;
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminRecord: AdminRecord | null;
  authReady: boolean;
  loading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signUpWithEmail: (
    email: string,
    pass: string,
    primaryRole: UserRole,
    name: string,
    districtId: string,
    town: string
  ) => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signInWithGoogle: () => Promise<UserProfile>;
  logout: () => Promise<void>;
  completeOnboarding: (
    primaryRole: UserRole,
    districtId: string,
    town: string,
    displayName?: string
  ) => Promise<void>;
  updateProfileDetails: (data: ProfileUpdateInput) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  recheckAdminAccess: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function toISOStringSafe(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function normalizeUserDoc(uid: string, raw: Record<string, unknown>, fallbackEmail?: string | null): UserProfile {
  const primaryRole = (raw.primaryRole || raw.role || 'fan') as UserRole;
  const rawRoles = Array.isArray(raw.roles) ? (raw.roles as UserRole[]) : [primaryRole];
  const districtId = typeof raw.districtId === 'string' ? raw.districtId : '';
  const districtObj = districtId ? getDistrictById(districtId) : undefined;
  const districtName =
    typeof raw.districtName === 'string' && raw.districtName
      ? raw.districtName
      : districtObj?.name || '';
  const town = typeof raw.town === 'string' ? raw.town : '';

  return {
    id: typeof raw.id === 'string' ? raw.id : uid,
    email: typeof raw.email === 'string' ? raw.email : fallbackEmail || '',
    displayName: typeof raw.displayName === 'string' && raw.displayName ? raw.displayName : 'COATC Member',
    photoURL: typeof raw.photoURL === 'string' && raw.photoURL ? raw.photoURL : undefined,
    phoneNumber: typeof raw.phoneNumber === 'string' ? raw.phoneNumber : undefined,
    primaryRole,
    roles: rawRoles,
    districtId,
    districtName,
    town,
    bio: typeof raw.bio === 'string' ? raw.bio : undefined,
    artistId: typeof raw.artistId === 'string' ? raw.artistId : undefined,
    teamId: typeof raw.teamId === 'string' ? raw.teamId : undefined,
    creatorId: typeof raw.creatorId === 'string' ? raw.creatorId : undefined,
    organizerName: typeof raw.organizerName === 'string' ? raw.organizerName : undefined,
    groupName: typeof raw.groupName === 'string' ? raw.groupName : undefined,
    specialization: typeof raw.specialization === 'string' ? raw.specialization : undefined,
    experience: typeof raw.experience === 'string' ? raw.experience : undefined,
    youtubeUrl: typeof raw.youtubeUrl === 'string' ? raw.youtubeUrl : undefined,
    onboardingCompleted: Boolean(raw.onboardingCompleted),
    isVerified: Boolean(raw.isVerified),
    accountStatus: raw.accountStatus === 'suspended' ? 'suspended' : 'active',
    isDemo: raw.isDemo === true ? true : undefined,
    createdAt: toISOStringSafe(raw.createdAt),
    updatedAt: toISOStringSafe(raw.updatedAt),
    role: primaryRole,
    location:
      typeof raw.location === 'string' && raw.location
        ? raw.location
        : town && districtName
        ? `${town}, ${districtName}`
        : districtName || town || '',
  };
}

function buildInitialNewUserDoc(user: User) {
  const email = user.email || '';
  const displayName = (user.displayName || email.split('@')[0] || 'COATC Member').trim().slice(0, 120);
  const payload: Record<string, unknown> = {
    id: user.uid,
    email,
    displayName,
    primaryRole: 'fan',
    roles: ['fan'],
    role: 'fan',
    districtId: '',
    districtName: '',
    town: '',
    location: '',
    onboardingCompleted: false,
    isVerified: false,
    accountStatus: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (user.photoURL && user.photoURL.length <= 2000) {
    payload.photoURL = user.photoURL;
  }
  return payload;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState<boolean>(false);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Prevents onAuthStateChanged from racing with email signup before the user's chosen role doc is written
  const signupInProgressRef = useRef<boolean>(false);
  // Deduplicates concurrent get/create calls for the same UID during popup sign-in
  const profileLoadPromiseRef = useRef<{ uid: string; promise: Promise<UserProfile> } | null>(null);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const checkServerAdminGrant = useCallback(
    async (
      uid: string
    ): Promise<{ isAdmin: boolean; isSuperAdmin: boolean; adminRecord: AdminRecord | null }> => {
      const OWNER_EMAIL = 'mamatdip@gmail.com';
      try {
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        if (!adminSnap.exists()) {
          return { isAdmin: false, isSuperAdmin: false, adminRecord: null };
        }
        const raw = adminSnap.data() as Record<string, unknown>;
        const status = raw.status === 'revoked' ? 'revoked' : raw.status === 'active' || raw.status === undefined ? 'active' : 'revoked';
        const rawRole = raw.role;
        if (rawRole !== 'super_admin' && rawRole !== 'admin') {
          return { isAdmin: false, isSuperAdmin: false, adminRecord: null };
        }
        const role = rawRole;
        const docEmail = typeof raw.email === 'string' ? raw.email.trim().toLowerCase() : '';
        const authEmail = (auth.currentUser?.email || '').trim().toLowerCase();
        const record: AdminRecord = {
          uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : uid,
          email: typeof raw.email === 'string' ? raw.email : '',
          displayName: typeof raw.displayName === 'string' ? raw.displayName : undefined,
          role,
          status,
          addedBy: typeof raw.addedBy === 'string' ? raw.addedBy : undefined,
          createdAt: toISOStringSafe(raw.createdAt),
          updatedAt: raw.updatedAt ? toISOStringSafe(raw.updatedAt) : undefined,
        };
        const active = status === 'active';
        const verifiedSuperAdmin =
          active && role === 'super_admin' && authEmail === OWNER_EMAIL && docEmail === OWNER_EMAIL;
        const verifiedRegularAdmin = active && role === 'admin';
        return {
          isAdmin: verifiedSuperAdmin || verifiedRegularAdmin,
          isSuperAdmin: verifiedSuperAdmin,
          adminRecord: record,
        };
      } catch {
        return { isAdmin: false, isSuperAdmin: false, adminRecord: null };
      }
    },
    []
  );

  // Fetches existing user doc without overwriting it; creates an initial pre-onboarding doc ONLY if absent.
  const loadOrCreateUserProfile = useCallback(async (user: User): Promise<UserProfile> => {
    if (profileLoadPromiseRef.current?.uid === user.uid) {
      return profileLoadPromiseRef.current.promise;
    }

    const promise = (async () => {
      const userRef = doc(db, 'users', user.uid);
      let snap;
      try {
        snap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }

      if (snap.exists()) {
        // Preserve ALL existing user roles, district, town, verification and profile data.
        return normalizeUserDoc(user.uid, snap.data() as Record<string, unknown>, user.email);
      }

      // Brand-new Firebase Auth account with no Firestore profile yet.
      const initialDoc = buildInitialNewUserDoc(user);
      try {
        await setDoc(userRef, initialDoc);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
      }

      return normalizeUserDoc(user.uid, {
        ...initialDoc,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }, user.email);
    })();

    profileLoadPromiseRef.current = { uid: user.uid, promise };
    try {
      return await promise;
    } finally {
      if (profileLoadPromiseRef.current?.uid === user.uid) {
        profileLoadPromiseRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    // Purge any legacy client-side demo/localStorage auth session from earlier builds
    try {
      localStorage.removeItem('coatc_user_profile');
    } catch {
      // ignore storage errors
    }

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (!user) {
        setUserProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminRecord(null);
        setAuthReady(true);
        setLoading(false);
        return;
      }

      // Skip auto-creation while signUpWithEmail is writing the user's selected role & district profile
      if (signupInProgressRef.current) {
        return;
      }

      try {
        const [profile, adminGrant] = await Promise.all([
          loadOrCreateUserProfile(user),
          checkServerAdminGrant(user.uid),
        ]);
        setUserProfile(profile);
        setIsAdmin(adminGrant.isAdmin);
        setIsSuperAdmin(adminGrant.isSuperAdmin);
        setAdminRecord(adminGrant.adminRecord);
        setAuthError(null);
      } catch (err) {
        setUserProfile(null);
        setIsAdmin(false);
        setIsSuperAdmin(false);
        setAdminRecord(null);
        setAuthError(getFriendlyAuthError(err));
      } finally {
        setAuthReady(true);
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [loadOrCreateUserProfile, checkServerAdminGrant]);

  const signUpWithEmail = async (
    email: string,
    pass: string,
    primaryRole: UserRole,
    name: string,
    districtId: string,
    town: string
  ) => {
    const trimmedEmail = email.trim();
    const trimmedName = name.trim();
    const trimmedTown = town.trim();

    if (!trimmedName) {
      throw new Error('Please enter your full name or display title.');
    }
    if (!trimmedEmail) {
      throw new Error('Please enter your email address.');
    }
    if (pass.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }
    if (!isPublicSignupRole(primaryRole)) {
      throw new Error('Invalid account role selected. Admin accounts cannot be created via public signup.');
    }
    const districtObj = getDistrictById(districtId);
    if (!districtObj) {
      throw new Error('Please select a valid district in Odisha.');
    }
    const finalTown = trimmedTown || getTownsForDistrict(districtObj.id)[0] || '';
    if (!finalTown) {
      throw new Error('Please select or enter your town.');
    }

    setLoading(true);
    setAuthError(null);
    signupInProgressRef.current = true;

    try {
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, pass);
      const user = cred.user;

      // Update Firebase Auth displayName (best-effort)
      try {
        await updateProfile(user, { displayName: trimmedName.slice(0, 120) });
      } catch (profileErr) {
        console.warn('Could not update Auth displayName:', profileErr);
      }

      const newUserPayload = {
        id: user.uid,
        email: user.email || trimmedEmail,
        displayName: trimmedName.slice(0, 120),
        primaryRole,
        roles: [primaryRole],
        role: primaryRole,
        districtId: districtObj.id,
        districtName: districtObj.name,
        town: finalTown.slice(0, 100),
        location: `${finalTown}, ${districtObj.name}`.slice(0, 200),
        onboardingCompleted: true,
        isVerified: false,
        accountStatus: 'active' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      try {
        await setDoc(doc(db, 'users', user.uid), newUserPayload);
      } catch (err) {
        const msg = getFriendlyAuthError(err);
        setAuthError(msg);
        handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}`);
      }

      const profile = normalizeUserDoc(
        user.uid,
        {
          ...newUserPayload,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        user.email
      );

      setCurrentUser(user);
      setUserProfile(profile);
      setIsAdmin(false);
      setIsSuperAdmin(false);
      setAdminRecord(null);

      // Send email verification link (non-blocking best-effort)
      try {
        await sendEmailVerification(user);
      } catch (verifyErr) {
        console.warn('Verification email could not be sent:', verifyErr);
      }
    } catch (err) {
      const friendly = getFriendlyAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    } finally {
      signupInProgressRef.current = false;
      setAuthReady(true);
      setLoading(false);
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !pass) {
      throw new Error('Please enter both your email address and password.');
    }

    setLoading(true);
    setAuthError(null);
    try {
      const cred = await signInWithEmailAndPassword(auth, trimmedEmail, pass);
      const [profile, adminGrant] = await Promise.all([
        loadOrCreateUserProfile(cred.user),
        checkServerAdminGrant(cred.user.uid),
      ]);
      setCurrentUser(cred.user);
      setUserProfile(profile);
      setIsAdmin(adminGrant.isAdmin);
      setIsSuperAdmin(adminGrant.isSuperAdmin);
      setAdminRecord(adminGrant.adminRecord);
    } catch (err) {
      const friendly = getFriendlyAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    } finally {
      setAuthReady(true);
      setLoading(false);
    }
  };

  const signInWithGoogle = async (): Promise<UserProfile> => {
    setLoading(true);
    setAuthError(null);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const [profile, adminGrant] = await Promise.all([
        loadOrCreateUserProfile(res.user),
        checkServerAdminGrant(res.user.uid),
      ]);
      setCurrentUser(res.user);
      setUserProfile(profile);
      setIsAdmin(adminGrant.isAdmin);
      setIsSuperAdmin(adminGrant.isSuperAdmin);
      setAdminRecord(adminGrant.adminRecord);
      return profile;
    } catch (err) {
      const friendly = getFriendlyAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    } finally {
      setAuthReady(true);
      setLoading(false);
    }
  };

  const completeOnboarding = async (
    primaryRole: UserRole,
    districtId: string,
    town: string,
    displayName?: string
  ) => {
    if (!currentUser || !userProfile) {
      throw new Error('You must be signed in to complete your profile.');
    }
    if (userProfile.onboardingCompleted) {
      throw new Error('Onboarding has already been completed for this account.');
    }
    if (!isPublicSignupRole(primaryRole)) {
      throw new Error('Invalid role selected. Admin privileges cannot be self-assigned.');
    }
    const districtObj = getDistrictById(districtId);
    if (!districtObj) {
      throw new Error('Please select a valid district in Odisha.');
    }
    const finalTown = (town || getTownsForDistrict(districtObj.id)[0] || '').trim();
    if (!finalTown) {
      throw new Error('Please select or enter your town.');
    }
    const finalName = (displayName ?? userProfile.displayName).trim().slice(0, 120);
    if (!finalName) {
      throw new Error('Please enter your display name.');
    }

    setLoading(true);
    setAuthError(null);
    try {
      const updates = {
        displayName: finalName,
        primaryRole,
        roles: [primaryRole],
        role: primaryRole,
        districtId: districtObj.id,
        districtName: districtObj.name,
        town: finalTown.slice(0, 100),
        location: `${finalTown}, ${districtObj.name}`.slice(0, 200),
        onboardingCompleted: true,
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(db, 'users', currentUser.uid), updates);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      }

      setUserProfile({
        ...userProfile,
        displayName: finalName,
        primaryRole,
        roles: [primaryRole],
        role: primaryRole,
        districtId: districtObj.id,
        districtName: districtObj.name,
        town: finalTown,
        location: `${finalTown}, ${districtObj.name}`,
        onboardingCompleted: true,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const friendly = getFriendlyAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    } finally {
      setLoading(false);
    }
  };

  const updateProfileDetails = async (data: ProfileUpdateInput) => {
    if (!currentUser || !userProfile) {
      throw new Error('You must be signed in to update your profile.');
    }
    const trimmedName = data.displayName.trim().slice(0, 120);
    if (!trimmedName) {
      throw new Error('Display name cannot be empty.');
    }
    const districtObj = getDistrictById(data.districtId);
    if (!districtObj) {
      throw new Error('Please select a valid district in Odisha.');
    }
    const finalTown = (data.town || getTownsForDistrict(districtObj.id)[0] || '').trim().slice(0, 100);
    if (!finalTown) {
      throw new Error('Please enter your town.');
    }

    const updates: Record<string, unknown> = {
      displayName: trimmedName,
      districtId: districtObj.id,
      districtName: districtObj.name,
      town: finalTown,
      location: `${finalTown}, ${districtObj.name}`.slice(0, 200),
      updatedAt: serverTimestamp(),
    };

    const nextPhotoURL =
      data.photoURL !== undefined
        ? validateSafeHttpsUrl(data.photoURL, 'Profile photo URL', 2000)
        : undefined;
    const nextYoutubeUrl =
      data.youtubeUrl !== undefined
        ? validateSafeHttpsUrl(data.youtubeUrl, 'YouTube / Channel URL', 300)
        : undefined;

    if (nextPhotoURL !== undefined) {
      updates.photoURL = nextPhotoURL;
    }
    if (data.phoneNumber !== undefined) {
      updates.phoneNumber = data.phoneNumber.trim().slice(0, 30);
    }
    if (data.bio !== undefined) {
      updates.bio = data.bio.trim().slice(0, 500);
    }
    if (data.organizerName !== undefined) {
      updates.organizerName = data.organizerName.trim().slice(0, 120);
    }
    if (data.groupName !== undefined) {
      updates.groupName = data.groupName.trim().slice(0, 120);
    }
    if (data.specialization !== undefined) {
      updates.specialization = data.specialization.trim().slice(0, 120);
    }
    if (data.experience !== undefined) {
      updates.experience = data.experience.trim().slice(0, 80);
    }
    if (nextYoutubeUrl !== undefined) {
      updates.youtubeUrl = nextYoutubeUrl;
    }

    try {
      await updateDoc(doc(db, 'users', currentUser.uid), updates);
    } catch (err) {
      const friendly = getFriendlyAuthError(err);
      setAuthError(friendly);
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.uid}`);
      } catch {
        throw new Error(friendly);
      }
    }

    // Keep Firebase Auth displayName / photoURL synced (best-effort)
    try {
      const authProfilePatch: { displayName: string; photoURL?: string } = {
        displayName: trimmedName,
      };
      if (nextPhotoURL !== undefined) {
        authProfilePatch.photoURL = nextPhotoURL;
      }
      await updateProfile(currentUser, authProfilePatch);
    } catch (profileErr) {
      console.warn('Could not sync Auth profile:', profileErr);
    }

    setUserProfile({
      ...userProfile,
      displayName: trimmedName,
      districtId: districtObj.id,
      districtName: districtObj.name,
      town: finalTown,
      location: `${finalTown}, ${districtObj.name}`,
      photoURL: nextPhotoURL !== undefined ? nextPhotoURL || undefined : userProfile.photoURL,
      phoneNumber: data.phoneNumber !== undefined ? data.phoneNumber.trim().slice(0, 30) : userProfile.phoneNumber,
      bio: data.bio !== undefined ? data.bio.trim().slice(0, 500) : userProfile.bio,
      organizerName:
        data.organizerName !== undefined
          ? data.organizerName.trim().slice(0, 120)
          : userProfile.organizerName,
      groupName:
        data.groupName !== undefined ? data.groupName.trim().slice(0, 120) : userProfile.groupName,
      specialization:
        data.specialization !== undefined
          ? data.specialization.trim().slice(0, 120)
          : userProfile.specialization,
      experience:
        data.experience !== undefined
          ? data.experience.trim().slice(0, 80)
          : userProfile.experience,
      youtubeUrl:
        nextYoutubeUrl !== undefined ? nextYoutubeUrl || undefined : userProfile.youtubeUrl,
      updatedAt: new Date().toISOString(),
    });
  };

  const sendVerificationEmail = async () => {
    if (!currentUser) {
      throw new Error('You must be signed in to send a verification email.');
    }
    try {
      await sendEmailVerification(currentUser);
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    }
  };

  const refreshAuthUser = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    setCurrentUser(auth.currentUser);
    const adminGrant = await checkServerAdminGrant(auth.currentUser.uid);
    setIsAdmin(adminGrant.isAdmin);
    setIsSuperAdmin(adminGrant.isSuperAdmin);
    setAdminRecord(adminGrant.adminRecord);
  };

  const recheckAdminAccess = useCallback(async (): Promise<boolean> => {
    const uid = auth.currentUser?.uid || currentUser?.uid;
    if (!uid) {
      setIsAdmin(false);
      setIsSuperAdmin(false);
      setAdminRecord(null);
      return false;
    }
    const adminGrant = await checkServerAdminGrant(uid);
    setIsAdmin(adminGrant.isAdmin);
    setIsSuperAdmin(adminGrant.isSuperAdmin);
    setAdminRecord(adminGrant.adminRecord);
    return adminGrant.isAdmin;
  }, [checkServerAdminGrant, currentUser?.uid]);

  const sendPasswordReset = async (email: string) => {
    const trimmed = email.trim();
    if (!trimmed) {
      throw new Error('Please enter your email address first.');
    }
    try {
      await sendPasswordResetEmail(auth, trimmed);
    } catch (err) {
      throw new Error(getFriendlyAuthError(err));
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      const friendly = getFriendlyAuthError(err);
      setAuthError(friendly);
      throw new Error(friendly);
    }
    setUserProfile(null);
    setCurrentUser(null);
    setIsAdmin(false);
    setIsSuperAdmin(false);
    setAdminRecord(null);
    setAuthError(null);
    try {
      localStorage.removeItem('coatc_user_profile');
    } catch {
      // ignore storage errors
    }
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        isAdmin,
        isSuperAdmin,
        adminRecord,
        authReady,
        loading,
        authError,
        clearAuthError,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        logout,
        completeOnboarding,
        updateProfileDetails,
        sendVerificationEmail,
        refreshAuthUser,
        recheckAdminAccess,
        sendPasswordReset,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
