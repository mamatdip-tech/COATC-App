import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  signInWithPopup,
} from 'firebase/auth';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider } from '../services/firebase';
import { UserProfile, UserRole } from '../types';
import { getDistrictById, getTownsForDistrict } from '../config/districts';

const ADMIN_EMAIL = 'mamatdip@gmail.com';

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  loginAsDemoUser: (role: UserRole) => Promise<void>;
  signUpWithEmail: (
    email: string,
    pass: string,
    primaryRole: UserRole,
    name: string,
    districtId: string,
    town: string
  ) => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateRoleAndLocation: (
    role: UserRole,
    districtId: string,
    town: string,
    additional?: Partial<UserProfile>
  ) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('coatc_user_profile');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        try {
          const userDoc = await getDoc(doc(db, 'users', user.uid));
          const isAdmin = user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

          if (userDoc.exists()) {
            const profile = userDoc.data() as UserProfile;
            if (isAdmin && profile.primaryRole !== 'admin') {
              profile.primaryRole = 'admin';
              profile.roles = Array.from(new Set([...(profile.roles || []), 'admin']));
            }
            setUserProfile(profile);
            localStorage.setItem('coatc_user_profile', JSON.stringify(profile));
          } else {
            const districtObj = getDistrictById('khordha');
            const newProf: UserProfile = {
              id: user.uid,
              email: user.email || 'user@coatc.org',
              displayName: user.displayName || (isAdmin ? 'Dibya Charan Dip' : 'Odisha Member'),
              primaryRole: isAdmin ? 'admin' : 'fan',
              roles: [isAdmin ? 'admin' : 'fan'],
              districtId: 'khordha',
              districtName: districtObj ? districtObj.name : 'Khordha',
              town: 'Bhubaneswar',
              photoURL: user.photoURL || undefined,
              onboardingCompleted: isAdmin,
              isVerified: isAdmin,
              accountStatus: 'active',
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            };
            try {
              await setDoc(doc(db, 'users', user.uid), newProf);
            } catch (err) {
              console.warn('Could not save user doc to Firestore:', err);
            }
            setUserProfile(newProf);
            localStorage.setItem('coatc_user_profile', JSON.stringify(newProf));
          }
        } catch (e) {
          console.warn('Could not fetch user profile from Firestore:', e);
        }
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const loginAsDemoUser = async (role: UserRole) => {
    setLoading(true);
    let name = 'Fan / Community Member';
    let teamId: string | undefined;
    let artistId: string | undefined;
    let creatorId: string | undefined;
    let districtId = 'khordha';
    let districtName = 'Khordha';
    let town = 'Bhubaneswar';

    switch (role) {
      case 'artist':
        name = 'Pandit Biswanath Dash (Individual Artist)';
        artistId = 'artist-1';
        districtId = 'puri';
        districtName = 'Puri';
        town = 'Puri';
        break;
      case 'kirtan_team':
        name = 'Sri Jagannath Sankirtan Mandala (Lead)';
        teamId = 'team-1';
        districtId = 'puri';
        districtName = 'Puri';
        town = 'Puri';
        break;
      case 'danda':
        name = 'Maa Danda Kali Sanskrutika Kaladala (Lead)';
        teamId = 'team-5';
        districtId = 'ganjam';
        districtName = 'Ganjam';
        town = 'Polasara';
        break;
      case 'krushnaguru':
        name = 'Sri Krushnaguru Bhakti Sansad (Lead)';
        teamId = 'team-6';
        districtId = 'nayagarh';
        districtName = 'Nayagarh';
        town = 'Nayagarh';
        break;
      case 'creator':
        name = 'Dibyashree Mohapatra (Creator / YouTuber)';
        creatorId = 'creator-1';
        districtId = 'khordha';
        districtName = 'Khordha';
        town = 'Bhubaneswar';
        break;
      case 'organizer':
        name = 'Puri Heritage Samiti (Organizer)';
        districtId = 'puri';
        districtName = 'Puri';
        town = 'Puri';
        break;
      case 'admin':
        name = 'Dibya Charan Dip (Platform Admin)';
        districtId = 'khordha';
        districtName = 'Khordha';
        town = 'Bhubaneswar';
        break;
      default:
        name = 'Odisha Cultural Enthusiast (Fan)';
        districtId = 'cuttack';
        districtName = 'Cuttack';
        town = 'Cuttack';
        break;
    }

    const demoProfile: UserProfile = {
      id: `demo-${role}-${Date.now().toString().slice(-4)}`,
      email: role === 'admin' ? ADMIN_EMAIL : `${role}@coatc.org`,
      displayName: name,
      primaryRole: role,
      roles: [role],
      districtId,
      districtName,
      town,
      artistId,
      teamId,
      creatorId,
      onboardingCompleted: true,
      isVerified: true,
      accountStatus: 'active',
      isDemo: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      role, // compatibility
      location: town, // compatibility
    };

    setUserProfile(demoProfile);
    localStorage.setItem('coatc_user_profile', JSON.stringify(demoProfile));
    setLoading(false);
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const user = res.user;
      const isAdmin = user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const districtObj = getDistrictById('khordha');
      const profile: UserProfile = {
        id: user.uid,
        email: user.email || 'user@coatc.org',
        displayName: user.displayName || (isAdmin ? 'Dibya Charan Dip' : 'Odisha Member'),
        primaryRole: isAdmin ? 'admin' : 'fan',
        roles: [isAdmin ? 'admin' : 'fan'],
        districtId: 'khordha',
        districtName: districtObj?.name || 'Khordha',
        town: 'Bhubaneswar',
        photoURL: user.photoURL || undefined,
        onboardingCompleted: isAdmin,
        isVerified: isAdmin,
        accountStatus: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      try {
        await setDoc(doc(db, 'users', user.uid), profile);
      } catch (e) {
        console.warn('Could not set user doc in firestore:', e);
      }
      setUserProfile(profile);
      localStorage.setItem('coatc_user_profile', JSON.stringify(profile));
    } catch (err: any) {
      console.warn('Google sign-in popup:', err?.message || err);
      if (!userProfile) {
        await loginAsDemoUser('fan');
      }
    } finally {
      setLoading(false);
    }
  };

  const signUpWithEmail = async (
    email: string,
    pass: string,
    primaryRole: UserRole,
    name: string,
    districtId: string,
    town: string
  ) => {
    setLoading(true);
    const dObj = getDistrictById(districtId);
    const districtName = dObj ? dObj.name : districtId;
    const finalTown = town || getTownsForDistrict(districtId)[0] || 'Main Town';
    const isAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

    // Prevent selecting admin in signup
    const safeRole: UserRole = isAdmin ? 'admin' : primaryRole === 'admin' ? 'fan' : primaryRole;

    try {
      const res = await createUserWithEmailAndPassword(auth, email, pass);
      const profile: UserProfile = {
        id: res.user.uid,
        email: res.user.email || email,
        displayName: name,
        primaryRole: safeRole,
        roles: [safeRole],
        districtId,
        districtName,
        town: finalTown,
        onboardingCompleted: true,
        isVerified: isAdmin,
        accountStatus: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        role: safeRole,
        location: `${finalTown}, ${districtName}`,
      };
      try {
        await setDoc(doc(db, 'users', res.user.uid), profile);
      } catch (err) {
        console.warn('Saved user locally due to network fallback:', err);
      }
      setUserProfile(profile);
      localStorage.setItem('coatc_user_profile', JSON.stringify(profile));
    } catch (err) {
      // Local fallback for offline/demo operation
      const mockProfile: UserProfile = {
        id: `usr-${Date.now().toString().slice(-6)}`,
        email,
        displayName: name,
        primaryRole: safeRole,
        roles: [safeRole],
        districtId,
        districtName,
        town: finalTown,
        onboardingCompleted: true,
        isVerified: isAdmin,
        accountStatus: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        role: safeRole,
        location: `${finalTown}, ${districtName}`,
      };
      setUserProfile(mockProfile);
      localStorage.setItem('coatc_user_profile', JSON.stringify(mockProfile));
    } finally {
      setLoading(false);
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email, pass);
    } catch (err) {
      const isAdmin = email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const mockProfile: UserProfile = {
        id: `usr-${Date.now().toString().slice(-6)}`,
        email,
        displayName: email.split('@')[0],
        primaryRole: isAdmin ? 'admin' : 'fan',
        roles: [isAdmin ? 'admin' : 'fan'],
        districtId: 'khordha',
        districtName: 'Khordha',
        town: 'Bhubaneswar',
        onboardingCompleted: true,
        isVerified: isAdmin,
        accountStatus: 'active',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        role: isAdmin ? 'admin' : 'fan',
        location: 'Bhubaneswar, Khordha',
      };
      setUserProfile(mockProfile);
      localStorage.setItem('coatc_user_profile', JSON.stringify(mockProfile));
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
    } catch (e) {
      // ignore
    }
    setUserProfile(null);
    setCurrentUser(null);
    localStorage.removeItem('coatc_user_profile');
  };

  const updateRoleAndLocation = async (
    primaryRole: UserRole,
    districtId: string,
    town: string,
    additional?: Partial<UserProfile>
  ) => {
    if (!userProfile) return;
    const dObj = getDistrictById(districtId);
    const districtName = dObj ? dObj.name : districtId;
    const updated: UserProfile = {
      ...userProfile,
      primaryRole,
      roles: Array.from(new Set([...userProfile.roles, primaryRole])),
      districtId,
      districtName,
      town,
      onboardingCompleted: true,
      updatedAt: new Date().toISOString(),
      role: primaryRole,
      location: `${town}, ${districtName}`,
      ...additional,
    };
    try {
      await setDoc(doc(db, 'users', userProfile.id), updated, { merge: true });
    } catch (err) {
      console.warn('Firestore user update fallback:', err);
    }
    setUserProfile(updated);
    localStorage.setItem('coatc_user_profile', JSON.stringify(updated));
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        userProfile,
        loading,
        loginAsDemoUser,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        logout,
        updateRoleAndLocation,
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
