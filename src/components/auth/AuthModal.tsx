import React, { useState } from 'react';
import {
  Users,
  Music,
  Flame,
  Sparkles,
  Video,
  Calendar,
  Heart,
  ShieldCheck,
  CheckCircle2,
  MapPin,
  ArrowRight,
  ArrowLeft,
  X,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/UIComponents';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types';
import { ODISHA_DISTRICTS, getTownsForDistrict } from '../../config/districts';
import BRAND_CONFIG from '../../config/brand';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: 'signin' | 'signup';
}

interface RoleOption {
  id: UserRole;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
}

const SIGNUP_ROLES: RoleOption[] = [
  {
    id: 'fan',
    label: 'Fan / Community Member',
    desc: 'Discover artists, follow teams, watch content and explore events.',
    icon: Heart,
    color: 'text-rose-600 bg-rose-50 border-rose-200',
  },
  {
    id: 'artist',
    label: 'Individual Artist',
    desc: 'Create your artist profile, showcase your talent and connect with audiences.',
    icon: Music,
    color: 'text-amber-600 bg-amber-50 border-amber-200',
  },
  {
    id: 'kirtan_team',
    label: 'Kirtan Team',
    desc: 'Create a Kirtan team profile, showcase performances and receive enquiries.',
    icon: Users,
    color: 'text-orange-600 bg-orange-50 border-orange-200',
  },
  {
    id: 'danda',
    label: 'Danda',
    desc: 'Create a Danda group profile, showcase traditional performances and connect with audiences and event organizers.',
    icon: Flame,
    color: 'text-red-600 bg-red-50 border-red-200',
  },
  {
    id: 'krushnaguru',
    label: 'Krushnaguru',
    desc: 'Create a Krushnaguru group profile, showcase cultural and devotional activities and connect with communities and event organizers.',
    icon: Sparkles,
    color: 'text-purple-600 bg-purple-50 border-purple-200',
  },
  {
    id: 'creator',
    label: 'Creator / YouTuber',
    desc: 'Publish original content, grow your audience and share your creative work.',
    icon: Video,
    color: 'text-blue-600 bg-blue-50 border-blue-200',
  },
  {
    id: 'organizer',
    label: 'Event Organizer',
    desc: 'Discover artists and teams, create events and manage enquiries.',
    icon: Calendar,
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  },
];

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, defaultMode = 'signup' }) => {
  const [isSignUp, setIsSignUp] = useState(defaultMode === 'signup');
  const [step, setStep] = useState<1 | 2>(1); // Step 1: Credentials, Step 2: Role & District
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('fan');
  const [selectedDistrict, setSelectedDistrict] = useState('khordha');
  const [selectedTown, setSelectedTown] = useState('Bhubaneswar');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { signUpWithEmail, signInWithEmail, signInWithGoogle, loginAsDemoUser } = useAuth();

  const towns = getTownsForDistrict(selectedDistrict);

  const handleDistrictChange = (districtId: string) => {
    setSelectedDistrict(districtId);
    const availableTowns = getTownsForDistrict(districtId);
    setSelectedTown(availableTowns[0] || 'Main Town');
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || (isSignUp && !name)) {
      setError('Please fill in all required credentials.');
      return;
    }
    setError(null);
    if (isSignUp) {
      setStep(2);
    } else {
      handleSignIn();
    }
  };

  const handleSignIn = async () => {
    setError(null);
    setLoading(true);
    try {
      await signInWithEmail(email, password);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Failed to sign in. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteSignUp = async () => {
    setError(null);
    setLoading(true);
    try {
      await signUpWithEmail(email, password, selectedRole, name, selectedDistrict, selectedTown);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Could not complete registration. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSelect = async (role: UserRole) => {
    setLoading(true);
    try {
      await loginAsDemoUser(role);
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isSignUp ? `Join ${BRAND_CONFIG.name}` : `Welcome Back to ${BRAND_CONFIG.name}`}
      maxWidth="lg"
    >
      <div className="space-y-4">
        {error && (
          <div className="p-3 text-xs bg-red-50 text-red-700 border border-red-200 rounded-xl">
            {error}
          </div>
        )}

        {isSignUp && step === 2 ? (
          // STEP 2: Role Selection & District/Town
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold text-stone-900 uppercase tracking-wider">
                  Step 2 of 2: Select Your Primary Role
                </span>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs text-amber-700 hover:underline flex items-center gap-1 font-medium"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
              </div>
              <p className="text-xs text-stone-500">
                Choose how you want to participate in the Odisha cultural community.
              </p>
            </div>

            {/* Role Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1">
              {SIGNUP_ROLES.map((r) => {
                const Icon = r.icon;
                const isSelected = selectedRole === r.id;
                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedRole(r.id)}
                    className={`p-3 rounded-2xl border text-left cursor-pointer transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-500/20 shadow-xs'
                        : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className={`p-1.5 rounded-xl border ${r.color}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="font-bold text-xs sm:text-sm text-stone-900">{r.label}</span>
                      </div>
                      <div
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-amber-600 bg-amber-600' : 'border-stone-300'
                        }`}
                      >
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                      </div>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-2 leading-relaxed">{r.desc}</p>
                  </div>
                );
              })}
            </div>

            {/* Location Selectors: District & Town */}
            <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200/80 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-stone-800">
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span>Your Location in Odisha</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    District (All 30 Districts)
                  </label>
                  <select
                    value={selectedDistrict}
                    onChange={(e) => handleDistrictChange(e.target.value)}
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
                  <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                    Town / City
                  </label>
                  <select
                    value={selectedTown}
                    onChange={(e) => setSelectedTown(e.target.value)}
                    className="w-full text-xs p-2.5 border border-stone-200 rounded-xl bg-white outline-none focus:ring-2 focus:ring-amber-500/20"
                  >
                    {towns.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <Button
              variant="primary"
              className="w-full py-2.5 font-bold shadow-md flex items-center justify-center gap-2"
              onClick={handleCompleteSignUp}
              disabled={loading}
            >
              <span>{loading ? 'Creating Account...' : 'Continue to COATC'}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          // STEP 1: Email / Password
          <form onSubmit={handleNextStep} className="space-y-3.5">
            {isSignUp && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Full Name / Display Title
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Satyabrata Jena / Puri Kala Mandali"
                  className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full text-xs p-2.5 border border-stone-200 rounded-xl outline-none focus:ring-2 focus:ring-amber-500/20"
              />
            </div>

            <Button
              variant="primary"
              type="submit"
              className="w-full py-2.5 font-bold shadow-md"
              disabled={loading}
            >
              {loading ? 'Processing...' : isSignUp ? 'Continue to Role Selection' : 'Sign In'}
            </Button>

            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-stone-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-stone-400 text-[10px] font-semibold tracking-wider">
                  Or continue with
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-2 px-3 border border-stone-200 rounded-xl text-xs font-semibold text-stone-700 hover:bg-stone-50 flex items-center justify-center gap-2 transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>Google Account</span>
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setStep(1);
                  setError(null);
                }}
                className="text-xs text-stone-600 hover:text-amber-700 font-medium"
              >
                {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
              </button>
            </div>
          </form>
        )}

        {/* Demo Roles Instant Login */}
        <div className="pt-3 border-t border-stone-100">
          <p className="text-[10px] uppercase font-bold text-stone-400 mb-2 tracking-wider text-center">
            Or test instantly as demo profile
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
            <button
              onClick={() => handleDemoSelect('fan')}
              className="p-1.5 rounded-lg border border-stone-200 text-stone-700 hover:bg-amber-50 hover:border-amber-300 font-medium text-center truncate"
            >
              Fan
            </button>
            <button
              onClick={() => handleDemoSelect('artist')}
              className="p-1.5 rounded-lg border border-amber-200 text-amber-900 bg-amber-50/50 hover:bg-amber-100 font-medium text-center truncate"
            >
              Artist
            </button>
            <button
              onClick={() => handleDemoSelect('kirtan_team')}
              className="p-1.5 rounded-lg border border-orange-200 text-orange-900 bg-orange-50/50 hover:bg-orange-100 font-medium text-center truncate"
            >
              Kirtan Team
            </button>
            <button
              onClick={() => handleDemoSelect('danda')}
              className="p-1.5 rounded-lg border border-red-200 text-red-900 bg-red-50/50 hover:bg-red-100 font-medium text-center truncate"
            >
              Danda
            </button>
            <button
              onClick={() => handleDemoSelect('krushnaguru')}
              className="p-1.5 rounded-lg border border-purple-200 text-purple-900 bg-purple-50/50 hover:bg-purple-100 font-medium text-center truncate"
            >
              Krushnaguru
            </button>
            <button
              onClick={() => handleDemoSelect('creator')}
              className="p-1.5 rounded-lg border border-blue-200 text-blue-900 bg-blue-50/50 hover:bg-blue-100 font-medium text-center truncate"
            >
              Creator
            </button>
            <button
              onClick={() => handleDemoSelect('organizer')}
              className="p-1.5 rounded-lg border border-emerald-200 text-emerald-900 bg-emerald-50/50 hover:bg-emerald-100 font-medium text-center truncate"
            >
              Organizer
            </button>
            <button
              onClick={() => handleDemoSelect('admin')}
              className="p-1.5 rounded-lg border border-stone-800 text-stone-900 bg-stone-100 hover:bg-stone-200 font-bold text-center truncate flex items-center justify-center gap-1"
            >
              <ShieldCheck className="w-3 h-3 text-amber-700" />
              <span>Admin</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};

export default AuthModal;
