import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Bell,
  Camera,
  HelpCircle,
  Info,
  KeyRound,
  Moon,
  Save,
  Sun,
  User,
} from 'lucide-react';
import { useTheme } from '../hooks/useTheme';
import { ALL_RAILWAY_PHOTOS, RAILWAY_PHOTOS } from '../utils/media';
import { API_BASE_URL } from '../services/api';
import { RailwayImage } from '../components/common/RailwayImage';
import { Badge } from '../components/common/Badge';
import { useToast } from '../components/common/Toast';

type Tab = 'profile' | 'security' | 'notifications' | 'appearance' | 'support';

export const Settings: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'profile';
  const [activeTab, setActiveTab] = useState<Tab>(
    ['profile', 'security', 'notifications', 'appearance', 'support'].includes(initialTab)
      ? initialTab
      : 'profile'
  );
  const { theme, setTheme } = useTheme();
  const { addToast } = useToast();

  const [fullName, setFullName] = useState('Railway Analytics User');
  const [email, setEmail] = useState('analyst@railai.local');
  const [role, setRole] = useState('B.Tech CS Final-Year Project');
  const [notifDelay, setNotifDelay] = useState(true);
  const [notifApi, setNotifApi] = useState(true);
  const [notifDigest, setNotifDigest] = useState(false);

  useEffect(() => {
    const t = searchParams.get('tab') as Tab;
    if (t && ['profile', 'security', 'notifications', 'appearance', 'support'].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const switchTab = (tab: Tab) => {
    setActiveTab(tab);
    setSearchParams(tab === 'profile' ? {} : { tab });
  };

  const handleSave = (label: string) => {
    addToast({
      type: 'success',
      title: `${label} Saved`,
      message: 'Local workspace preference updated. Connect FastAPI auth to persist server-side.',
    });
  };

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Password', icon: KeyRound },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'appearance', label: 'Theme & API', icon: Sun },
    { id: 'support', label: 'Help, About & Credits', icon: HelpCircle },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <section className="relative overflow-hidden rounded-3xl">
        <RailwayImage
          photo={RAILWAY_PHOTOS.wag12Loco}
          priority
          className="min-h-[156px]"
          showCaption
          overlayClassName="bg-gradient-to-r from-rail-navy/95 via-rail-navy/82 to-rail-blue/40"
        >
          <div className="relative z-10 flex flex-col justify-between gap-2 p-6 sm:p-8">
            <Badge variant="info" className="w-fit">
              Workspace Configuration
            </Badge>
            <div>
              <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">
                Settings &amp; Support
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-200">
                Manage profile preferences, theme settings, backend endpoint info, and verified photography credits.
              </p>
            </div>
          </div>
        </RailwayImage>
      </section>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-rail-navy text-white shadow-sm dark:bg-rail-cyan dark:text-rail-navy'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0B1D36] dark:text-slate-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'profile' && (
        <div className="rail-card max-w-2xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">User Profile</h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Full Name
              </label>
              <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="rail-input" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Email Address
              </label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="rail-input" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Role / Organization
              </label>
              <input value={role} onChange={(e) => setRole(e.target.value)} className="rail-input" />
            </div>
          </div>
          <button type="button" onClick={() => handleSave('Profile')} className="rail-btn-primary text-xs">
            <Save className="h-4 w-4" /> Save Profile Changes
          </button>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="rail-card max-w-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Password Settings</h3>
            <Badge variant="info">FastAPI Auth Ready</Badge>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Connect JWT / session authentication endpoints in FastAPI to enforce server-side password updates.
          </p>
          <div className="space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Current Password</label>
              <input type="password" placeholder="••••••••" className="rail-input" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold">New Password</label>
              <input type="password" placeholder="Minimum 8 characters" className="rail-input" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold">Confirm New Password</label>
              <input type="password" placeholder="Re-enter new password" className="rail-input" />
            </div>
          </div>
          <button type="button" onClick={() => handleSave('Security')} className="rail-btn-primary text-xs">
            Update Password
          </button>
        </div>
      )}

      {activeTab === 'notifications' && (
        <div className="rail-card max-w-2xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Notification Preferences
          </h3>
          {[
            {
              title: 'High Delay Probability Alerts',
              desc: 'Highlight journeys where predicted delay probability exceeds 65%.',
              value: notifDelay,
              set: setNotifDelay,
            },
            {
              title: 'Backend API Connectivity Notices',
              desc: 'Notify when FastAPI transitions between online and demo/offline mode.',
              value: notifApi,
              set: setNotifApi,
            },
            {
              title: 'Weekly Analytics Summary Digest',
              desc: 'Prepare periodic PDF/CSV digest reminders.',
              value: notifDigest,
              set: setNotifDigest,
            },
          ].map((item) => (
            <label
              key={item.title}
              className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-slate-200/80 p-4 dark:border-slate-800"
            >
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={item.value}
                onChange={(e) => item.set(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-rail-cyan focus:ring-rail-cyan"
              />
            </label>
          ))}
          <button type="button" onClick={() => handleSave('Notifications')} className="rail-btn-primary text-xs">
            Save Preferences
          </button>
        </div>
      )}

      {activeTab === 'appearance' && (
        <div className="grid max-w-3xl grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rail-card p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">Theme Settings</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-xs font-semibold transition ${
                  theme === 'light'
                    ? 'border-rail-cyan bg-sky-50 text-rail-navy'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Sun className="h-5 w-5" /> Light Mode
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-xs font-semibold transition ${
                  theme === 'dark'
                    ? 'border-rail-cyan bg-rail-navy text-white'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                <Moon className="h-5 w-5" /> Dark Mode
              </button>
            </div>
          </div>

          <div className="rail-card p-6 space-y-3">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Application &amp; API Info
            </h3>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-500">Application</dt>
                <dd className="font-semibold">RailAI v1.0.0</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-slate-500">Configured API URL</dt>
                <dd className="truncate font-mono text-rail-blue dark:text-rail-cyan">
                  {API_BASE_URL}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Frontend Stack</dt>
                <dd className="font-semibold">React 18 + TS + Vite</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Expected Backend</dt>
                <dd className="font-semibold">FastAPI + PostgreSQL</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {activeTab === 'support' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rail-card p-6 space-y-3">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <Info className="h-5 w-5 text-rail-cyan" />
                About RailAI
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                RailAI is an enterprise-style AI-powered railway delay prediction and analytics dashboard designed as a final-year B.Tech Computer Science project. It cleanly separates historical records, ML model inference outputs, and illustrative offline previews so stakeholders never confuse demo visuals with live railway operations.
              </p>
              <div className="rounded-xl bg-slate-50 p-3 text-xs dark:bg-slate-900/50">
                <p className="font-semibold text-slate-800 dark:text-slate-100">
                  Expected FastAPI Endpoints
                </p>
                <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                  <li>GET /api/health</li>
                  <li>GET /api/analytics</li>
                  <li>GET /api/trains</li>
                  <li>GET /api/predictions</li>
                  <li>GET /api/models/metrics</li>
                  <li>POST /api/predict/classification</li>
                  <li>POST /api/predict/duration</li>
                  <li>POST /api/predict/propagation-risk</li>
                </ul>
              </div>
            </div>

            <div className="rail-card p-6 space-y-3">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <HelpCircle className="h-5 w-5 text-rail-blue dark:text-rail-cyan" />
                Help &amp; Frequently Asked Questions
              </h3>
              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Why are Model Performance scores showing “—”?
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    To avoid fabricated ML metrics, RailAI only populates Accuracy, Precision, Recall, F1, ROC-AUC, MAE, RMSE, and R² once GET /api/models/metrics responds from your backend.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    How do I connect my FastAPI backend?
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    Copy <code>.env.example</code> to <code>.env</code>, set <code>VITE_API_BASE_URL</code> to your running FastAPI server, and enable CORS for your Vite dev origin.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-slate-800 dark:text-slate-100">
                    Is live Indian Railways GPS / NTES data used here?
                  </p>
                  <p className="mt-0.5 text-slate-500 dark:text-slate-400">
                    No. RailAI explicitly avoids creating fake live railway running status.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Authentic Indian Railways Photo Gallery & Credits */}
          <div className="rail-card p-6">
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <Camera className="h-5 w-5 text-rail-cyan" />
                Authentic Indian Railways Photography Credits
              </h3>
              <Badge variant="neutral">Wikimedia Commons</Badge>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {ALL_RAILWAY_PHOTOS.map((photo) => (
                <a
                  key={photo.id}
                  href={photo.sourcePage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group overflow-hidden rounded-2xl border border-slate-200/80 transition hover:border-rail-cyan dark:border-slate-800"
                >
                  <RailwayImage
                    photo={photo}
                    className="h-32"
                    imgClassName="group-hover:scale-105"
                  />
                  <div className="p-3 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-white">{photo.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {photo.category} • {photo.license}
                    </p>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
