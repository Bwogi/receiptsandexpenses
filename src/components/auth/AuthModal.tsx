import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Cloud, Eye, EyeOff, Loader2, Lock, Mail, User, X } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  defaultName?: string;
  onClose: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (email: string, password: string, displayName?: string) => Promise<void>;
}

export function AuthModal({
  isOpen,
  initialMode = 'login',
  defaultName = '',
  onClose,
  onLogin,
  onRegister,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(defaultName);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const emailRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const submittingRef = useRef(submitting);
  submittingRef.current = submitting;

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setDisplayName(defaultName);
    setPassword('');
    setShowPassword(false);
    setErrorMsg('');
    setSubmitting(false);

    const timer = window.setTimeout(() => {
      emailRef.current?.focus();
    }, 40);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !submittingRef.current) onCloseRef.current();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, initialMode, defaultName]);

  if (!isOpen) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter your email and password.');
      return;
    }
    if (mode === 'register' && password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await onLogin(cleanEmail, password);
      } else {
        await onRegister(cleanEmail, password, displayName.trim());
      }
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Something went wrong. Please try again.';
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    'h-11 w-full rounded-2xl border border-slate-200/90 bg-[#F5F7FA] pl-10 pr-4 text-base text-[#161B2E] outline-none transition placeholder:text-[#8B97AE] focus:border-[#1E2438] focus:bg-white sm:text-sm dark:border-[#2A3248] dark:bg-[#1F2537] dark:text-[#F2F5FA] dark:placeholder:text-[#6E7A94] dark:focus:border-[#8CE3CB] dark:focus:bg-[#242C42]';

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#0D111C]/60 px-3.5 pt-10 pb-6 backdrop-blur-xs sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="surface-card w-full max-w-md rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-2xl sm:p-6 dark:border-[#262E43] dark:bg-[#171C2B]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#CCEFEF] text-[#155E63] dark:bg-[#193338] dark:text-[#8CE3CB]">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="text-lg font-extrabold tracking-tight text-[#161B2E] dark:text-[#F2F5FA]"
              >
                {mode === 'login' ? 'Sign in to Receiptzy' : 'Create your account'}
              </h2>
              <p className="text-xs text-[#64708A] dark:text-[#8E9AB2]">
                Sync your daily goals across phone &amp; desktop
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F3F5F8] text-[#4C5870] transition hover:bg-[#E7EBF2] hover:text-[#161B2E] disabled:opacity-50 dark:bg-[#1F2537] dark:text-[#A0ADC6] dark:hover:bg-[#2A334B] dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 grid grid-cols-2 rounded-full bg-[#F3F5F8] p-1 dark:bg-[#1F2537]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setErrorMsg('');
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              mode === 'login'
                ? 'bg-white text-[#161B2E] shadow-xs dark:bg-[#8CE3CB] dark:text-[#141926]'
                : 'text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setErrorMsg('');
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              mode === 'register'
                ? 'bg-white text-[#161B2E] shadow-xs dark:bg-[#8CE3CB] dark:text-[#141926]'
                : 'text-[#64708A] hover:text-[#161B2E] dark:text-[#8E9AB2] dark:hover:text-white'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {mode === 'register' && (
            <div>
              <label
                htmlFor="auth-name-input"
                className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]"
              >
                First Name (optional)
              </label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7B879E]" />
                <input
                  id="auth-name-input"
                  type="text"
                  autoComplete="given-name"
                  placeholder="e.g., Alex"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email-input"
              className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]"
            >
              Email
            </label>
            <div className="relative mt-1.5">
              <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7B879E]" />
              <input
                ref={emailRef}
                id="auth-email-input"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="auth-password-input"
              className="block text-xs font-semibold text-[#4C5870] dark:text-[#A0ADC6]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#7B879E]" />
              <input
                id="auth-password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                required
                minLength={mode === 'register' ? 8 : 1}
                placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                className={`${inputClass} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-[#7B879E] transition hover:text-[#161B2E] dark:hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/12 dark:text-rose-300">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1E2438] px-5 text-sm font-semibold text-white shadow-md transition hover:bg-[#2B334E] active:scale-[0.99] disabled:opacity-60 dark:bg-[#8CE3CB] dark:text-[#141926] dark:hover:bg-[#76D8BD]"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {submitting
                ? mode === 'login'
                  ? 'Signing in…'
                  : 'Creating account…'
                : mode === 'login'
                  ? 'Sign In & Sync'
                  : 'Create Free Account'}
            </span>
          </button>
        </form>

        <p className="mt-4 text-center text-[11px] leading-relaxed text-[#7B879E] dark:text-[#7E8BA3]">
          {mode === 'register'
            ? 'Any income you already logged on this device will automatically sync to your new account.'
            : 'Offline-first: keep logging even without signal — syncs automatically when you reconnect.'}
        </p>
      </div>
    </div>
  );
}
