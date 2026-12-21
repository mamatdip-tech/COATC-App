import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';
import { UserRole } from '../types';

// Initialize Firebase SDK cleanly
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const storageBucketName = firebaseConfig.storageBucket || '';
export const isStorageConfigured = Boolean(storageBucketName);
export const storage = getStorage(app);

export type StorageAvailability = 'checking' | 'available' | 'not_provisioned' | 'unknown';

let cachedStorageStatus: StorageAvailability | null = null;

/**
 * Non-destructive check to detect whether the Firebase Storage bucket actually exists
 * before prompting mobile users to upload a large MP4 file.
 * Does NOT enable billing or modify project resources.
 */
export async function checkStorageAvailability(forceRefresh = false): Promise<StorageAvailability> {
  if (!isStorageConfigured) return 'not_provisioned';
  if (!forceRefresh && cachedStorageStatus) return cachedStorageStatus;

  try {
    const res = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(storageBucketName)}/o?maxResults=1`,
      { method: 'GET' }
    );
    if (res.status === 404) {
      cachedStorageStatus = 'not_provisioned';
      return cachedStorageStatus;
    }
    // 200 (listable) or 401/403 (bucket exists and protected by rules) both mean Storage is active.
    if (res.ok || res.status === 401 || res.status === 403) {
      cachedStorageStatus = 'available';
      return cachedStorageStatus;
    }
    cachedStorageStatus = 'unknown';
    return cachedStorageStatus;
  } catch {
    cachedStorageStatus = 'unknown';
    return cachedStorageStatus;
  }
}

export const PUBLIC_SIGNUP_ROLES: readonly UserRole[] = [
  'fan',
  'artist',
  'kirtan_team',
  'danda',
  'krushnaguru',
  'creator',
  'organizer',
] as const;

export function isPublicSignupRole(role: string): role is UserRole {
  return (PUBLIC_SIGNUP_ROLES as readonly string[]).includes(role);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Safely converts Firestore errors (including structured JSON errors thrown by
 * handleFirestoreError) into clear, user-facing plain-English messages without
 * leaking auth metadata JSON into UI error banners.
 */
export function getFriendlyFirestoreError(
  error: unknown,
  fallback = 'Something went wrong while communicating with Firestore. Please try again.'
): string {
  let rawMessage = error instanceof Error ? error.message : String(error || '');

  // Extract inner error string if thrown by handleFirestoreError
  if (rawMessage.startsWith('{') && rawMessage.includes('"operationType"')) {
    try {
      const parsed = JSON.parse(rawMessage) as { error?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim().length > 0) {
        rawMessage = parsed.error;
      }
    } catch {
      // Keep rawMessage fallback handling below
    }
  }

  const lower = rawMessage.toLowerCase();
  if (lower.includes('missing or insufficient permissions') || lower.includes('permission-denied')) {
    return 'Permission denied by Firestore security rules. Please make sure you are signed in with the right account and try again.';
  }
  if (lower.includes('quota-exceeded') || lower.includes('resource-exhausted')) {
    return 'Firestore free-plan quota limit reached. Please try again later.';
  }
  if (lower.includes('failed-precondition') || lower.includes('requires an index')) {
    return 'A Firestore database query index is missing for this view. Please contact the administrator.';
  }
  if (lower.includes('the client is offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Unable to reach Firebase right now. Please check your internet connection and try again.';
  }
  if (lower.includes('unauthenticated')) {
    return 'Please sign in to complete this action.';
  }
  if (lower.includes('not-found') || lower.includes('no document to update')) {
    return 'The requested record no longer exists.';
  }

  return rawMessage || fallback;
}

export function getFriendlyAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'This sign-in method is not enabled in the Firebase Console yet. Please enable Email/Password (or Google) under Authentication → Sign-in method.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead or reset your password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
    case 'auth/missing-password':
      return 'Please enter your password.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Please check your credentials and try again.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact COATC support.';
    case 'auth/too-many-requests':
      return 'Too many failed attempts. Please wait a few minutes and try again.';
    case 'auth/network-request-failed':
      return 'Network error while connecting to Firebase. Please check your internet connection.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing. Please try again.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in request was cancelled. Please try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.';
    case 'auth/unauthorized-domain':
      return 'This app domain is not authorized for Firebase Authentication. Add this domain in Firebase Console → Authentication → Settings → Authorized domains.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'permission-denied':
      return 'Permission denied while saving your profile to Firestore. Please contact the administrator.';
    default:
      if (message.includes('permission-denied') || message.includes('Missing or insufficient permissions')) {
        return 'Missing or insufficient permissions while accessing your profile in Firestore.';
      }
      if (message.includes('the client is offline')) {
        return 'Unable to reach Firebase right now. Please check your internet connection and try again.';
      }
      return message || 'Authentication failed. Please try again.';
  }
}

// Validate connection to Firestore on boot
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

testConnection();

export default app;
