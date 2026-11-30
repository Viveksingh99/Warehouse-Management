import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock, Warehouse } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

const LOGIN_ATTEMPT_TIMEOUT_MS = 15_000;
const LOGIN_RETRY_BUDGET_MS = 90_000;
const LOGIN_RETRY_DELAY_MS = 3_000;

function isServerWakeupError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.status === 502 || err.status === 503 || err.status === 504;
  }
  return true;
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);

    try {
      const deadline = Date.now() + LOGIN_RETRY_BUDGET_MS;

      while (true) {
        const remainingMs = deadline - Date.now();
        const attemptTimeoutMs = Math.min(LOGIN_ATTEMPT_TIMEOUT_MS, Math.max(remainingMs, 1));
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), attemptTimeoutMs);
        try {
          await login(username, password, controller.signal);
          if (mountedRef.current) {
            setStatusMessage(null);
            navigate('/', { replace: true });
          }
          return;
        } catch (err) {
          if (!mountedRef.current) return;

          const finalError =
            err instanceof ApiError
              ? err.message
              : 'Unable to sign in. Verify the API server is reachable.';

          if (!isServerWakeupError(err)) {
            setStatusMessage(null);
            setError(finalError);
            return;
          }

          const remainingBeforeDelay = deadline - Date.now();
          if (remainingBeforeDelay <= 0) {
            setStatusMessage(null);
            setError(finalError);
            return;
          }

          setStatusMessage('The server is waking up (free-tier hosting). Retrying...');
          await waitMs(Math.min(LOGIN_RETRY_DELAY_MS, remainingBeforeDelay));
          if (!mountedRef.current) return;

          if (Date.now() >= deadline) {
            setStatusMessage(null);
            setError(finalError);
            return;
          }
        } finally {
          window.clearTimeout(timeoutId);
        }
      }
    } finally {
      if (mountedRef.current) {
        setSubmitting(false);
      }
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-white">
            <Warehouse className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            GridFlow WMS
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to access the 5×5 warehouse control floor.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {statusMessage && (
            <div
              role="status"
              data-testid="login-status"
              className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
            >
              {statusMessage}
            </div>
          )}

          {error && (
            <div
              role="alert"
              data-testid="login-error"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-username" className="block text-sm font-medium text-slate-700">
              Username
            </label>
            <input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            data-testid="login-submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
