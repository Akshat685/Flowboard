import { lazy, Suspense, useId, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers,
  Lock,
  LogIn,
  Mail,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  User,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/features/auth/hooks/AuthContext';
import { useTheme } from '@/hooks/useTheme';
import { errorMessage } from '@/utils/errors';
import { BrandMark } from '@/components/common/BrandMark';
import { StaticFlowIllustration } from '@/features/auth/components/StaticFlowIllustration';
import { useGsapEntrance } from '@/utils/motion';

const SpatialFlowCanvas = lazy(() => import('@/features/auth/components/SpatialFlowCanvas'));

const PASSWORD_CHECKS = [
  { label: '8–72 characters', test: (v) => v.length >= 8 && v.length <= 72 },
  { label: 'Starts with uppercase', test: (v) => /^[A-Z]/.test(v) },
  { label: 'Includes a number', test: (v) => /\d/.test(v) },
  { label: 'Includes a symbol', test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export default function AuthPage({ mode }) {
  const { user, signIn, registerAccount } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [passwordDraft, setPasswordDraft] = useState('');
  const pending = useRef(false);
  const shellRef = useRef(null);
  const nameId = useId();
  const emailId = useId();
  const passwordId = useId();
  const register = mode === 'register';

  useGsapEntrance(shellRef, '.auth-stagger', mode, { y: 8, stagger: 0.03, duration: 0.28 });

  if (user) return <Navigate to="/boards" replace />;

  return (
    <main id="main-content" tabIndex={-1} className="auth-page" ref={shellRef}>
      <section className="auth-showcase" aria-label="Flowboard workspace overview">
        <div className="auth-showcase-inner">
          <div className="auth-brand-row auth-stagger">
            <BrandMark size={30} />
            <span className="auth-brand-wordmark">Flowboard</span>
          </div>

          <div className="auth-headline-block auth-stagger">
            <p className="eyebrow">STRUCTURED TASK ORCHESTRATION</p>
            <h1>
              Calm structure for <span className="auth-accent-line">work that actually ships.</span>
            </h1>
            <p className="auth-showcase-copy">
              Organize projects across boards, columns, priorities, due dates, and shared team
              workspaces with live session synchronization.
            </p>
          </div>

          <div className="auth-canvas-stage auth-stagger">
            <Suspense fallback={<StaticFlowIllustration />}>
              <SpatialFlowCanvas />
            </Suspense>
          </div>

          <ul className="auth-capability-list auth-stagger" aria-label="Core capabilities">
            <li>
              <Radio size={15} aria-hidden="true" />
              <span>Real-time multi-tab board sync</span>
            </li>
            <li>
              <Layers size={15} aria-hidden="true" />
              <span>Workflow presets &amp; drag-and-drop</span>
            </li>
            <li>
              <ShieldCheck size={15} aria-hidden="true" />
              <span>Role-scoped team sharing</span>
            </li>
          </ul>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-panel-top">
          <div className="auth-mobile-brand" aria-hidden="true">
            <BrandMark size={24} />
            <span>Flowboard</span>
          </div>

          <nav className="auth-mode-switch" aria-label="Authentication mode">
            <Link
              to="/login"
              className={!register ? 'active' : ''}
              aria-current={!register ? 'page' : undefined}
            >
              <LogIn size={13} aria-hidden="true" />
              <span>Sign in</span>
            </Link>
            <Link
              to="/register"
              className={register ? 'active' : ''}
              aria-current={register ? 'page' : undefined}
            >
              <UserPlus size={13} aria-hidden="true" />
              <span>Create account</span>
            </Link>
          </nav>

          <button
            type="button"
            className="theme-toggle"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun size={16} aria-hidden="true" />
            ) : (
              <Moon size={16} aria-hidden="true" />
            )}
          </button>
        </div>

        <form
          className="auth-form"
          onSubmit={async (event) => {
            event.preventDefault();
            if (pending.current) return;
            pending.current = true;
            setError('');
            setBusy(true);
            const data = new FormData(event.currentTarget);
            const input = {
              email: String(data.get('email') ?? ''),
              password: String(data.get('password') ?? ''),
              ...(register ? { name: String(data.get('name') ?? '') } : {}),
            };
            try {
              if (register) {
                await registerAccount(input);
                setPasswordDraft('');
                navigate('/login', { replace: true, state: { registered: true } });
              } else {
                await signIn(input);
              }
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              pending.current = false;
              setBusy(false);
            }
          }}
        >
          <div className="auth-form-header">
            <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
            <p className="muted">
              {register
                ? 'Set up your credentials to start organizing boards.'
                : 'Sign in with your email and password to continue.'}
            </p>
          </div>

          {!register && location.state?.registered && (
            <div className="status-banner status-success" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>Account created successfully. Please sign in.</span>
            </div>
          )}

          {register && (
            <div className="field-group">
              <label htmlFor={nameId}>Name</label>
              <div className="input-shell">
                <User size={15} className="input-leading-icon" aria-hidden="true" />
                <input
                  id={nameId}
                  disabled={busy}
                  name="name"
                  required
                  maxLength={80}
                  autoComplete="name"
                  placeholder="Alex Mercer"
                />
              </div>
            </div>
          )}

          <div className="field-group">
            <label htmlFor={emailId}>Email</label>
            <div className="input-shell">
              <Mail size={15} className="input-leading-icon" aria-hidden="true" />
              <input
                id={emailId}
                disabled={busy}
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
                placeholder="you@company.com"
              />
            </div>
          </div>

          <div className="field-group">
            <label htmlFor={passwordId}>Password</label>
            <div className="input-shell has-trailing">
              <Lock size={15} className="input-leading-icon" aria-hidden="true" />
              <input
                id={passwordId}
                disabled={busy}
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                maxLength={72}
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={register ? 'Create a strong secret' : 'Enter your secret'}
                onChange={register ? (e) => setPasswordDraft(e.target.value) : undefined}
                {...(register
                  ? {
                      pattern: '[A-Z](?=.*[0-9])(?=.*[^A-Za-z0-9]).{7,71}',
                      title:
                        'Start with a capital letter and include letters, a number, and 1 special character',
                    }
                  : {})}
              />
              <button
                type="button"
                className="input-trailing-btn"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide characters' : 'Show characters'}
                title={showPassword ? 'Hide' : 'Show'}
              >
                {showPassword ? (
                  <EyeOff size={15} aria-hidden="true" />
                ) : (
                  <Eye size={15} aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {register && (
            <div className="password-rules" aria-label="Password requirements">
              <small className="password-rules-hint">
                Start with a capital letter. Include letters, a number, and 1 special character
                (8–72 characters).
              </small>
              <ul className="password-checklist">
                {PASSWORD_CHECKS.map((rule) => {
                  const passed = rule.test(passwordDraft);
                  return (
                    <li key={rule.label} className={passed ? 'passed' : ''}>
                      <Check size={12} aria-hidden="true" />
                      <span>{rule.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-lg auth-submit" disabled={busy}>
            {busy && <span className="spinner spinner-sm" aria-hidden="true" />}
            <span>{busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}</span>
            {!busy && <ArrowRight size={16} aria-hidden="true" />}
          </button>

          <p className="auth-footer-link">
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Already registered? Sign in' : 'Create an account'}
            </Link>
          </p>
        </form>
      </section>
    </main>
  );
}
