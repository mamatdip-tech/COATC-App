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
import { doc, getDoc, getDocFromServer, setDoc, updateDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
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
import firebaseConfig from '../../firebase-applet-config.json';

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

export type AdminCheckStatus =
  | 'idle'
  | 'granted'
  | 'signed_out'
  | 'missing_doc'
  | 'revoked'
  | 'invalid_role'
  | 'owner_email_mismatch'
  | 'whitespace_mismatch'
  | 'permission_denied'
  | 'network_error';

export interface AdminCheckDiagnostic {
  checkedAt: string;
  projectId: string;
  databaseId: string;
  firestorePath: string;
  fullResourcePath: string;
  uid: string;
  uidMatchesRulePattern: boolean;
  authUserEmail: string | null;
  tokenEmail: string | null;
  tokenEmailVerified: boolean | null;
  signInProvider: string | null;
  providerEmails: string[];
  tokenRefreshed: boolean;
  readSource: 'server' | 'cache_then_server' | 'cache_fallback' | 'none';
  docExists: boolean | null;
  fromCache: boolean | null;
  docFieldNames: string[];
  roleType: string | null;
  roleValuePreview: string | null;
  statusType: string | null;
  statusValuePreview: string | null;
  emailType: string | null;
  emailMatchesOwner: boolean | null;
  expectedOwnerEmail: string;
  docEmailValue: string | null;
  failedCheck: string | null;
  rawErrorCode: string | null;
  rawErrorMessage: string | null;
  restProbeStatus: number | null;
  restProbeSummary: string | null;
  failureReason: AdminCheckStatus;
  failureMessage: string | null;
}

export interface AdminCheckResult {
  granted: boolean;
  status: AdminCheckStatus;
  message: string | null;
  diagnostic: AdminCheckDiagnostic | null;
}

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  adminRecord: AdminRecord | null;
  adminCheckStatus: AdminCheckStatus;
  adminCheckMessage: string | null;
  adminCheckDiagnostic: AdminCheckDiagnostic | null;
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
  recheckAdminAccess: () => Promise<AdminCheckResult>;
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
  const [adminCheckStatus, setAdminCheckStatus] = useState<AdminCheckStatus>('idle');
  const [adminCheckMessage, setAdminCheckMessage] = useState<string | null>(null);
  const [adminCheckDiagnostic, setAdminCheckDiagnostic] = useState<AdminCheckDiagnostic | null>(null);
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
      user: User,
      options?: { forceServer?: boolean; forceRefreshToken?: boolean }
    ): Promise<{
      isAdmin: boolean;
      isSuperAdmin: boolean;
      adminRecord: AdminRecord | null;
      status: AdminCheckStatus;
      message: string | null;
      diagnostic: AdminCheckDiagnostic;
    }> => {
      const OWNER_EMAIL = 'ddibyacharan@gmail.com';
      const uid = user.uid;
      const projectId = firebaseConfig.projectId;
      const databaseId = firebaseConfig.firestoreDatabaseId;
      const firestorePath = `admins/${uid}`;
      const fullResourcePath = `projects/${projectId}/databases/${databaseId}/documents/admins/${uid}`;
      const forceServer = options?.forceServer === true;
      let forceRefreshToken = options?.forceRefreshToken === true;
      let freshIdToken = '';

      const diagnostic: AdminCheckDiagnostic = {
        checkedAt: new Date().toISOString(),
        projectId,
        databaseId,
        firestorePath,
        fullResourcePath,
        uid,
        uidMatchesRulePattern: /^[a-zA-Z0-9_-]{1,128}$/.test(uid),
        authUserEmail: user.email || null,
        tokenEmail: null,
        tokenEmailVerified: null,
        signInProvider: null,
        providerEmails: (user.providerData || []).map((p) => `${p.providerId}:${p.email || '(empty)'}`),
        tokenRefreshed: false,
        readSource: 'none',
        docExists: null,
        fromCache: null,
        docFieldNames: [],
        roleType: null,
        roleValuePreview: null,
        statusType: null,
        statusValuePreview: null,
        emailType: null,
        emailMatchesOwner: null,
        expectedOwnerEmail: OWNER_EMAIL,
        docEmailValue: null,
        failedCheck: null,
        rawErrorCode: null,
        rawErrorMessage: null,
        restProbeStatus: null,
        restProbeSummary: null,
        failureReason: 'idle',
        failureMessage: null,
      };

      const logAndReturn = (result: {
        isAdmin: boolean;
        isSuperAdmin: boolean;
        adminRecord: AdminRecord | null;
        status: AdminCheckStatus;
        message: string | null;
      }) => {
        diagnostic.failureReason = result.status;
        diagnostic.failureMessage = result.message;
        if (result.isAdmin) {
          console.info('[COATC Admin Verification] GRANTED', {
            uid: diagnostic.uid,
            tokenEmail: diagnostic.tokenEmail,
            firestorePath: diagnostic.fullResourcePath,
            role: result.adminRecord?.role,
            isSuperAdmin: result.isSuperAdmin,
          });
        } else {
          console.group('[COATC Admin Verification Trace — DENIED]');
          console.warn('Failure Reason:', diagnostic.failureReason);
          console.warn('Message:', diagnostic.failureMessage);
          console.log('Firebase Auth UID:', diagnostic.uid, '| validIdPattern:', diagnostic.uidMatchesRulePattern);
          console.log('user.email:', diagnostic.authUserEmail, '| token.claims.email:', diagnostic.tokenEmail, '| emailVerified:', diagnostic.tokenEmailVerified);
          console.log('signInProvider:', diagnostic.signInProvider, '| providerData:', diagnostic.providerEmails);
          console.log('tokenRefreshed:', diagnostic.tokenRefreshed, '| readSource:', diagnostic.readSource);
          console.log('Exact Firestore Path:', diagnostic.fullResourcePath);
          console.log('docExists:', diagnostic.docExists, '| fromCache:', diagnostic.fromCache, '| fields:', diagnostic.docFieldNames);
          console.log('role:', diagnostic.roleType, JSON.stringify(diagnostic.roleValuePreview), '| status:', diagnostic.statusType, JSON.stringify(diagnostic.statusValuePreview));
          console.log('expectedOwnerEmail:', diagnostic.expectedOwnerEmail, '| doc.email:', diagnostic.docEmailValue, '| emailType:', diagnostic.emailType, '| emailMatchesOwner:', diagnostic.emailMatchesOwner);
          if (diagnostic.failedCheck) {
            console.warn('Exact Failing Check:', diagnostic.failedCheck);
          }
          if (diagnostic.rawErrorCode || diagnostic.rawErrorMessage) {
            console.error('Firestore Error:', diagnostic.rawErrorCode, diagnostic.rawErrorMessage);
          }
          if (diagnostic.restProbeStatus !== null) {
            console.log('REST Cross-Check:', diagnostic.restProbeStatus, diagnostic.restProbeSummary);
          }
          console.groupEnd();
        }
        return { ...result, diagnostic };
      };

      // Step 1: Read signed ID token email claim used by Firestore Security Rules
      let tokenEmail = '';
      try {
        let tokenResult = await user.getIdTokenResult(forceRefreshToken);
        diagnostic.tokenRefreshed = forceRefreshToken;
        tokenEmail = typeof tokenResult.claims.email === 'string' ? tokenResult.claims.email.trim().toLowerCase() : '';
        diagnostic.tokenEmail = tokenEmail || null;
        diagnostic.tokenEmailVerified =
          typeof tokenResult.claims.email_verified === 'boolean' ? tokenResult.claims.email_verified : null;
        diagnostic.signInProvider = tokenResult.signInProvider || null;
        freshIdToken = tokenResult.token;
        if (!tokenEmail && !forceRefreshToken) {
          forceRefreshToken = true;
          tokenResult = await user.getIdTokenResult(true);
          diagnostic.tokenRefreshed = true;
          tokenEmail = typeof tokenResult.claims.email === 'string' ? tokenResult.claims.email.trim().toLowerCase() : '';
          diagnostic.tokenEmail = tokenEmail || null;
          diagnostic.tokenEmailVerified =
            typeof tokenResult.claims.email_verified === 'boolean' ? tokenResult.claims.email_verified : null;
          diagnostic.signInProvider = tokenResult.signInProvider || null;
          freshIdToken = tokenResult.token;
        }
      } catch (tokenErr) {
        console.warn('[COATC Admin Verification] Could not read Firebase ID token claims:', tokenErr);
      }

      const fallbackUserEmail = (
        user.email ||
        user.providerData?.find((p) => p.email)?.email ||
        auth.currentUser?.email ||
        ''
      )
        .trim()
        .toLowerCase();
      const effectiveAuthEmail = tokenEmail || fallbackUserEmail;

      const adminDocRef = doc(db, 'admins', uid);

      // Step 2: Read-only REST cross-check helper (runs only on explicit server re-check errors)
      const runReadOnlyRestProbe = async () => {
        if (!freshIdToken) return;
        try {
          const url = `https://firestore.googleapis.com/v1/${fullResourcePath}?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
          const res = await fetch(url, {
            method: 'GET',
            headers: { Authorization: `Bearer ${freshIdToken}` },
          });
          diagnostic.restProbeStatus = res.status;
          const text = await res.text();
          try {
            const parsed = JSON.parse(text) as {
              error?: { status?: string; message?: string };
              fields?: Record<string, Record<string, unknown>>;
            };
            if (parsed.error) {
              diagnostic.restProbeSummary = `${parsed.error.status || 'ERROR'}: ${parsed.error.message || ''}`.trim();
            } else if (parsed.fields) {
              diagnostic.restProbeSummary = `200 OK (fields: ${Object.keys(parsed.fields).join(', ')})`;
            } else {
              diagnostic.restProbeSummary = `${res.status} OK`;
            }
          } catch {
            diagnostic.restProbeSummary = text.slice(0, 180);
          }
        } catch (probeErr) {
          diagnostic.restProbeStatus = 0;
          diagnostic.restProbeSummary = probeErr instanceof Error ? probeErr.message : String(probeErr);
        }
      };

      try {
        let adminSnap;
        if (forceServer) {
          try {
            diagnostic.readSource = 'server';
            adminSnap = await getDocFromServer(adminDocRef);
          } catch (serverErr) {
            const code =
              typeof serverErr === 'object' && serverErr !== null && 'code' in serverErr
                ? String((serverErr as { code?: unknown }).code)
                : '';
            if (code === 'unavailable' || code === 'failed-precondition') {
              diagnostic.readSource = 'cache_fallback';
              adminSnap = await getDoc(adminDocRef);
            } else {
              throw serverErr;
            }
          }
        } else {
          diagnostic.readSource = 'cache_then_server';
          adminSnap = await getDoc(adminDocRef);
          // If the cached snapshot says missing, double-check live server once in case the doc was just created
          if (!adminSnap.exists()) {
            try {
              adminSnap = await getDocFromServer(adminDocRef);
              diagnostic.readSource = 'server';
            } catch {
              // Keep initial snapshot if offline/server check fails
            }
          }
        }

        diagnostic.docExists = adminSnap.exists();
        diagnostic.fromCache = adminSnap.metadata.fromCache;

        if (!adminSnap.exists()) {
          if (forceServer) {
            await runReadOnlyRestProbe();
          }
          return logAndReturn({
            isAdmin: false,
            isSuperAdmin: false,
            adminRecord: null,
            status: 'missing_doc',
            message: `No document was found at ${fullResourcePath}. Confirm the Document ID matches your exact Auth UID (${uid}) with no extra spaces.`,
          });
        }

        const raw = adminSnap.data() as Record<string, unknown>;
        diagnostic.docFieldNames = Object.keys(raw).sort();
        diagnostic.roleType = raw.role === null ? 'null' : typeof raw.role;
        diagnostic.roleValuePreview =
          typeof raw.role === 'string'
            ? raw.role.slice(0, 60)
            : raw.role === undefined
            ? '(missing)'
            : String(raw.role).slice(0, 60);
        diagnostic.statusType = raw.status === null ? 'null' : typeof raw.status;
        diagnostic.statusValuePreview =
          typeof raw.status === 'string'
            ? raw.status.slice(0, 60)
            : raw.status === undefined
            ? '(missing)'
            : String(raw.status).slice(0, 60);
        diagnostic.emailType = raw.email === null ? 'null' : typeof raw.email;

        const rawRoleStr = typeof raw.role === 'string' ? raw.role : '';
        const rawStatusStr = typeof raw.status === 'string' ? raw.status : undefined;
        const normalizedRole = rawRoleStr.trim().toLowerCase();

        // Catch non-string status (e.g. boolean true) which rules reject
        if (raw.status !== undefined && typeof raw.status !== 'string') {
          return logAndReturn({
            isAdmin: false,
            isSuperAdmin: false,
            adminRecord: null,
            status: 'revoked',
            message: `Your ${firestorePath} document has "status" stored as type "${diagnostic.statusType}" instead of string "active". Change it to a string field set to "active" in Firestore Console.`,
          });
        }

        const normalizedStatus =
          rawStatusStr === undefined ? 'active' : rawStatusStr.trim().toLowerCase();

        // Catch invisible leading/trailing whitespace in Firestore Console fields (rules cannot trim strings)
        if (
          (rawRoleStr && rawRoleStr !== rawRoleStr.trim()) ||
          (rawStatusStr && rawStatusStr !== rawStatusStr.trim())
        ) {
          return logAndReturn({
            isAdmin: false,
            isSuperAdmin: false,
            adminRecord: null,
            status: 'whitespace_mismatch',
            message:
              'Your admins document contains extra spaces in the "role" or "status" field. Edit the document in Firestore Console and remove any leading/trailing spaces.',
          });
        }

        if (normalizedRole !== 'super_admin' && normalizedRole !== 'admin') {
          return logAndReturn({
            isAdmin: false,
            isSuperAdmin: false,
            adminRecord: null,
            status: 'invalid_role',
            message: `Your ${firestorePath} document exists, but its "role" field is ${diagnostic.roleValuePreview} (${diagnostic.roleType}). It must be string "super_admin" or "admin".`,
          });
        }

        const role = normalizedRole as 'super_admin' | 'admin';
        const status: 'active' | 'revoked' = normalizedStatus === 'active' ? 'active' : 'revoked';

        const rawEmailStr = typeof raw.email === 'string' ? raw.email : '';
        const docEmail = rawEmailStr.trim().toLowerCase();
        diagnostic.docEmailValue =
          raw.email === undefined
            ? '(missing)'
            : raw.email === null
            ? 'null'
            : typeof raw.email === 'string'
            ? raw.email || '(empty)'
            : String(raw.email).slice(0, 120);
        diagnostic.emailMatchesOwner =
          raw.email === undefined || raw.email === ''
            ? true
            : typeof raw.email === 'string' && docEmail === OWNER_EMAIL;

        const record: AdminRecord = {
          uid: typeof raw.uid === 'string' && raw.uid ? raw.uid : uid,
          email: docEmail || effectiveAuthEmail,
          displayName: typeof raw.displayName === 'string' ? raw.displayName : undefined,
          role,
          status,
          addedBy: typeof raw.addedBy === 'string' ? raw.addedBy : undefined,
          createdAt: toISOStringSafe(raw.createdAt),
          updatedAt: raw.updatedAt ? toISOStringSafe(raw.updatedAt) : undefined,
        };

        if (status !== 'active') {
          return logAndReturn({
            isAdmin: false,
            isSuperAdmin: false,
            adminRecord: record,
            status: 'revoked',
            message: `Your ${firestorePath} document exists, but its "status" is "${rawStatusStr || 'revoked'}" instead of "active".`,
          });
        }

        if (role === 'super_admin') {
          if (raw.email !== undefined && raw.email !== null && typeof raw.email !== 'string') {
            diagnostic.failedCheck = 'AuthContext.tsx:raw.email non-string type';
            return logAndReturn({
              isAdmin: false,
              isSuperAdmin: false,
              adminRecord: record,
              status: 'owner_email_mismatch',
              message: `Your ${firestorePath} document has "email" stored as type "${diagnostic.emailType}". Remove it or change it to string "${OWNER_EMAIL}".`,
            });
          }
          if (raw.email === null) {
            diagnostic.failedCheck = 'AuthContext.tsx:raw.email === null';
            return logAndReturn({
              isAdmin: false,
              isSuperAdmin: false,
              adminRecord: record,
              status: 'owner_email_mismatch',
              message: `Your ${firestorePath} document has "email" set to null, which Firestore rules reject. Delete the email field or set it to string "${OWNER_EMAIL}".`,
            });
          }
          if (rawEmailStr && rawEmailStr !== rawEmailStr.trim()) {
            diagnostic.failedCheck = 'AuthContext.tsx:raw.email leading/trailing whitespace';
            return logAndReturn({
              isAdmin: false,
              isSuperAdmin: false,
              adminRecord: record,
              status: 'whitespace_mismatch',
              message:
                'Your admins document contains extra spaces in the "email" field. Remove leading/trailing spaces or delete the optional email field.',
            });
          }
          if (effectiveAuthEmail !== OWNER_EMAIL) {
            diagnostic.failedCheck = 'AuthContext.tsx:effectiveAuthEmail !== OWNER_EMAIL';
            return logAndReturn({
              isAdmin: false,
              isSuperAdmin: false,
              adminRecord: record,
              status: 'owner_email_mismatch',
              message: `Super Admin access requires signing in with the designated owner account (${OWNER_EMAIL}). Current account: ${effectiveAuthEmail || 'unknown'}.`,
            });
          }
          if (docEmail && docEmail !== OWNER_EMAIL) {
            diagnostic.failedCheck = 'AuthContext.tsx:docEmail !== OWNER_EMAIL';
            return logAndReturn({
              isAdmin: false,
              isSuperAdmin: false,
              adminRecord: record,
              status: 'owner_email_mismatch',
              message: `Your ${firestorePath} document has email "${rawEmailStr}", which does not match the owner account (${OWNER_EMAIL}).`,
            });
          }
          return logAndReturn({
            isAdmin: true,
            isSuperAdmin: true,
            adminRecord: record,
            status: 'granted',
            message: null,
          });
        }

        return logAndReturn({
          isAdmin: true,
          isSuperAdmin: false,
          adminRecord: record,
          status: 'granted',
          message: null,
        });
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code?: unknown }).code)
            : 'unknown';
        const rawMessage = err instanceof Error ? err.message : String(err);
        diagnostic.rawErrorCode = code;
        diagnostic.rawErrorMessage = rawMessage;

        if (forceServer) {
          await runReadOnlyRestProbe();
        }

        if (code === 'permission-denied') {
          return logAndReturn({
            isAdmin: false,
            isSuperAdmin: false,
            adminRecord: null,
            status: 'permission_denied',
            message: `Firestore denied reading ${firestorePath} (${rawMessage}). Sign out and sign back in to refresh your session token, then click Re-check Admin Access.`,
          });
        }
        return logAndReturn({
          isAdmin: false,
          isSuperAdmin: false,
          adminRecord: null,
          status: 'network_error',
          message: `Firestore read error (${code}): ${rawMessage}`,
        });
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
        setAdminCheckStatus('signed_out');
        setAdminCheckMessage(null);
        setAdminCheckDiagnostic(null);
        setAuthReady(true);
        setLoading(false);
        return;
      }

      // Skip auto-creation while signUpWithEmail is writing the user's selected role & district profile
      if (signupInProgressRef.current) {
        return;
      }

      try {
        const [profileRes, adminRes] = await Promise.allSettled([
          loadOrCreateUserProfile(user),
          checkServerAdminGrant(user),
        ]);

        if (adminRes.status === 'fulfilled') {
          setIsAdmin(adminRes.value.isAdmin);
          setIsSuperAdmin(adminRes.value.isSuperAdmin);
          setAdminRecord(adminRes.value.adminRecord);
          setAdminCheckStatus(adminRes.value.status);
          setAdminCheckMessage(adminRes.value.message);
          setAdminCheckDiagnostic(adminRes.value.diagnostic);
        } else {
          setIsAdmin(false);
          setIsSuperAdmin(false);
          setAdminRecord(null);
          setAdminCheckStatus('network_error');
          setAdminCheckMessage('Could not verify admin access with Firestore right now.');
          setAdminCheckDiagnostic(null);
        }

        if (profileRes.status === 'fulfilled') {
          setUserProfile(profileRes.value);
          setAuthError(null);
        } else {
          setUserProfile(null);
          setAuthError(getFriendlyAuthError(profileRes.reason));
        }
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
        checkServerAdminGrant(cred.user, { forceServer: true, forceRefreshToken: true }),
      ]);
      setCurrentUser(cred.user);
      setUserProfile(profile);
      setIsAdmin(adminGrant.isAdmin);
      setIsSuperAdmin(adminGrant.isSuperAdmin);
      setAdminRecord(adminGrant.adminRecord);
      setAdminCheckStatus(adminGrant.status);
      setAdminCheckMessage(adminGrant.message);
      setAdminCheckDiagnostic(adminGrant.diagnostic);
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
        checkServerAdminGrant(res.user, { forceServer: true, forceRefreshToken: true }),
      ]);
      setCurrentUser(res.user);
      setUserProfile(profile);
      setIsAdmin(adminGrant.isAdmin);
      setIsSuperAdmin(adminGrant.isSuperAdmin);
      setAdminRecord(adminGrant.adminRecord);
      setAdminCheckStatus(adminGrant.status);
      setAdminCheckMessage(adminGrant.message);
      setAdminCheckDiagnostic(adminGrant.diagnostic);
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
    const adminGrant = await checkServerAdminGrant(auth.currentUser, {
      forceServer: true,
      forceRefreshToken: true,
    });
    setIsAdmin(adminGrant.isAdmin);
    setIsSuperAdmin(adminGrant.isSuperAdmin);
    setAdminRecord(adminGrant.adminRecord);
    setAdminCheckStatus(adminGrant.status);
    setAdminCheckMessage(adminGrant.message);
    setAdminCheckDiagnostic(adminGrant.diagnostic);
  };

  const recheckAdminAccess = useCallback(async (): Promise<AdminCheckResult> => {
    const activeUser = auth.currentUser || currentUser;
    if (!activeUser) {
      setIsAdmin(false);
      setIsSuperAdmin(false);
      setAdminRecord(null);
      setAdminCheckStatus('signed_out');
      setAdminCheckMessage('Please sign in first to verify admin access.');
      setAdminCheckDiagnostic(null);
      return {
        granted: false,
        status: 'signed_out',
        message: 'Please sign in first to verify admin access.',
        diagnostic: null,
      };
    }

    try {
      await activeUser.reload();
    } catch (reloadErr) {
      console.warn('Could not reload Firebase Auth user before admin re-check:', reloadErr);
    }

    const refreshedUser = auth.currentUser || activeUser;
    setCurrentUser(refreshedUser);

    const adminGrant = await checkServerAdminGrant(refreshedUser, {
      forceServer: true,
      forceRefreshToken: true,
    });
    setIsAdmin(adminGrant.isAdmin);
    setIsSuperAdmin(adminGrant.isSuperAdmin);
    setAdminRecord(adminGrant.adminRecord);
    setAdminCheckStatus(adminGrant.status);
    setAdminCheckMessage(adminGrant.message);
    setAdminCheckDiagnostic(adminGrant.diagnostic);
    return {
      granted: adminGrant.isAdmin,
      status: adminGrant.status,
      message: adminGrant.message,
      diagnostic: adminGrant.diagnostic,
    };
  }, [checkServerAdminGrant, currentUser]);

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
    setAdminCheckStatus('signed_out');
    setAdminCheckMessage(null);
    setAdminCheckDiagnostic(null);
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
        adminCheckStatus,
        adminCheckMessage,
        adminCheckDiagnostic,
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
