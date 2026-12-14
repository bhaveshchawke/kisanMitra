import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.error ||
          'Authentication failed. Please check your credentials and server connection.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#DCE0D5] text-[#132211]">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" className="text-[#132211]">
            <circle cx="12" cy="5.5" r="3" fill="currentColor" />
            <circle cx="18" cy="10" r="3" fill="currentColor" />
            <circle cx="15.8" cy="17" r="3" fill="currentColor" />
            <circle cx="8.2" cy="17" r="3" fill="currentColor" />
            <circle cx="6" cy="10" r="3" fill="currentColor" />
            <circle cx="12" cy="12" r="2.2" fill="#DCE0D5" />
          </svg>
          <div className="leading-[1.05]">
            <span className="font-display block text-sm font-bold">KrishiMitra</span>
            <span className="font-display block text-sm font-bold">Crop Doctor</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 border border-[#132211]/30 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider">
          <Lock className="h-3.5 w-3.5" />
          Protected Portal
        </span>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-12">
        <div className="mb-10 h-56 w-full overflow-hidden border border-[#132211]/15 sm:h-72">
          <img
            src="https://images.unsplash.com/photo-1530836369250-ef72a3f5cda8?auto=format&fit=crop&w=1600&q=80"
            alt="Greenhouse crop cultivation"
            className="h-full w-full object-cover"
          />
        </div>

        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <h1 className="font-display text-4xl font-bold leading-[0.98] sm:text-5xl">
              Agri-Expert
              <br />
              Portal
            </h1>
            <p className="max-w-sm text-sm leading-relaxed text-[#132211]/80">
              Authorized agricultural experts and administrators sign in here to review WhatsApp
              escalations, monitor 15 km disease clusters, and issue preventive farmer advisories.
            </p>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit} className="bg-[#C7EC6B] p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label htmlFor="expert-email" className="block text-xs font-medium">
                    Expert Email *
                  </label>
                  <input
                    id="expert-email"
                    type="email"
                    autoComplete="username"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="botanical-input mt-1"
                    placeholder="expert@domain.in"
                  />
                </div>
                <div>
                  <label htmlFor="expert-password" className="block text-xs font-medium">
                    Password *
                  </label>
                  <input
                    id="expert-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="botanical-input mt-1"
                    placeholder="Enter password"
                  />
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="border border-[#132211] bg-[#DCE0D5]/90 px-3 py-2 text-xs font-medium"
                >
                  {error}
                </div>
              )}

              <div className="pt-2">
                <button type="submit" disabled={submitting} className="pill-btn-dark w-full py-3">
                  {submitting ? 'Verifying Credentials...' : 'Sign In to Dashboard'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
