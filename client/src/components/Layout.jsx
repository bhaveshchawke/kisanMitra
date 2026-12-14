import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut, ShieldCheck, UserCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function BotanicalMark() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      className="text-[#132211] shrink-0"
      aria-hidden="true"
    >
      <circle cx="12" cy="5.5" r="3" fill="currentColor" />
      <circle cx="18" cy="10" r="3" fill="currentColor" />
      <circle cx="15.8" cy="17" r="3" fill="currentColor" />
      <circle cx="8.2" cy="17" r="3" fill="currentColor" />
      <circle cx="6" cy="10" r="3" fill="currentColor" />
      <circle cx="12" cy="12" r="2.2" fill="#DCE0D5" />
    </svg>
  );
}

const navItems = [
  { to: '/', label: 'Overview', end: true },
  { to: '/expert-queue', label: 'Expert Queue' },
  { to: '/outbreak-map', label: 'Outbreak Radar' },
  { to: '/farmers', label: 'Farmers' },
  { to: '/khata', label: 'Kisan Khata' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#DCE0D5] text-[#132211]">
      <header className="border-b border-[#132211]/15 bg-[#DCE0D5]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <NavLink to="/" className="flex items-center gap-2.5">
            <BotanicalMark />
            <div className="leading-[1.05]">
              <span className="font-display block text-sm font-bold tracking-tight">
                KrishiMitra
              </span>
              <span className="font-display block text-sm font-bold tracking-tight">
                Crop Doctor
              </span>
            </div>
          </NavLink>

          <nav className="flex items-center gap-6 text-xs sm:text-sm font-medium">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `transition hover:opacity-70 ${
                    isActive ? 'underline underline-offset-4 decoration-2 font-semibold' : ''
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-4">
            <span className="hidden md:inline-flex items-center gap-1 border border-[#132211]/30 px-2.5 py-1 text-[11px] font-medium uppercase tracking-wide">
              <ShieldCheck className="h-3.5 w-3.5" />
              {user?.role || 'expert'}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-70"
              title={`Signed in as ${user?.email || ''}`}
            >
              <UserCircle2 className="h-5 w-5" />
              <span className="hidden sm:inline">{user?.name?.split(' ')[0] || 'Expert'}</span>
              <LogOut className="h-3.5 w-3.5 ml-1" />
            </button>
            <NavLink to="/expert-queue" className="pill-btn-dark">
              OPEN QUEUE
            </NavLink>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-6 sm:px-8 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
