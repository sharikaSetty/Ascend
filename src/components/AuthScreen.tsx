import { FormEvent, useState } from 'react';
import { AlertTriangle, LogIn, Shield, UserPlus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface AuthScreenProps {
  externalNotice?: string | null;
}

export function AuthScreen({ externalNotice }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [playerName, setPlayerName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: 'login' | 'signup') => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase) {
      setError('Supabase is not configured. Check your .env credentials.');
      return;
    }

    setError(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
        }
      } else {
        const trimmedName = playerName.trim();
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: trimmedName ? { player_name: trimmedName } : undefined,
          },
        });

        if (signUpError) {
          setError(signUpError.message);
          return;
        }

        if (data.user && !data.session) {
          const { error: autoSignInError } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (autoSignInError) {
            setError(autoSignInError.message);
          }
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="card card-violet auth-card">
        <div className="auth-brand">
          <span className="site-logo-mark" aria-hidden="true">
            <Shield size={20} />
          </span>
          <div>
            <h1 className="auth-title">ASCEND</h1>
            <p className="auth-subtitle">Solo Quest RPG Tracker — Cloud Sync</p>
          </div>
        </div>

        <div className="auth-tabs" role="tablist" aria-label="Authentication mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => switchMode('login')}
          >
            <LogIn size={15} aria-hidden="true" />
            <span>Log In</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'btn-primary' : 'btn-ghost'}
            onClick={() => switchMode('signup')}
          >
            <UserPlus size={15} aria-hidden="true" />
            <span>Sign Up</span>
          </button>
        </div>

        {mode === 'signup' && (
          <div className="auth-warning" role="alert">
            <AlertTriangle size={18} aria-hidden="true" />
            <div className="auth-warning-body">
              <div className="auth-warning-title">Inactivity Policy</div>
              <p className="auth-warning-text">
                Accounts inactive for <strong>more than 1 month</strong> will be automatically deleted.
              </p>
            </div>
          </div>
        )}

        {(externalNotice || error) && (
          <div className="auth-alert auth-alert-error" role="alert">
            {error ?? externalNotice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'signup' && (
            <label className="auth-field">
              <span>Player Name (optional)</span>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="e.g., Shadow Player"
                maxLength={40}
                autoComplete="nickname"
              />
            </label>
          )}

          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@example.com"
              autoComplete="email"
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </label>

          <button type="submit" className="btn-primary auth-submit" disabled={loading}>
            {loading
              ? mode === 'login'
                ? 'Signing in…'
                : 'Creating account…'
              : mode === 'login'
                ? 'Log In to Ascend'
                : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
