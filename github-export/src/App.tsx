import React, { useState, useEffect } from 'react';
import { HeartPulse, Globe, Moon, ShieldAlert, Sun, User } from 'lucide-react';
import { CarePulseProvider, useCarePulse } from './context/CarePulseContext';
import { LANGUAGE_LABELS, type Language } from './i18n/translations';
import { PatientDashboard } from './components/PatientDashboard';
import { CaretakerPortal } from './components/CaretakerPortal';

type AppView = 'patient' | 'caretaker';
type ThemeMode = 'light' | 'dark';

const AppShell: React.FC = () => {
  const [view, setView] = useState<AppView>('patient');
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem('medalert_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const { alerts, language, setLanguage, t } = useCarePulse();
  const unreadCount = alerts.filter((a) => !a.acknowledged).length;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('medalert_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  return (
    <div className={`app-root view-${view}`}>
      <header className="top-nav">
        <div className="brand">
          <div className="brand-logo-wrap">
            <HeartPulse size={24} className="brand-icon" aria-hidden="true" />
          </div>
          <div>
            <span className="brand-name">MedAlert</span>
            <span className="brand-tagline">{t.tagline}</span>
          </div>
        </div>

        <div className="nav-right">
          <nav className="view-switcher" aria-label="Interface Switcher">
            <button
              type="button"
              onClick={() => setView('patient')}
              className={`nav-tab ${view === 'patient' ? 'active' : ''}`}
              aria-pressed={view === 'patient'}
            >
              <User size={18} aria-hidden="true" />
              <span>{t.patientView}</span>
            </button>

            <button
              type="button"
              onClick={() => setView('caretaker')}
              className={`nav-tab ${view === 'caretaker' ? 'active' : ''}`}
              aria-pressed={view === 'caretaker'}
            >
              <ShieldAlert size={18} aria-hidden="true" />
              <span>{t.caretakerPortal}</span>
              {unreadCount > 0 && (
                <span className="nav-alert-badge" aria-label={`${unreadCount} unread alerts`}>
                  {unreadCount}
                </span>
              )}
            </button>
          </nav>

          <div className="lang-switcher" aria-label="Language selector">
            <Globe size={16} aria-hidden="true" />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
              className="lang-select"
              aria-label="Select language"
            >
              {(Object.keys(LANGUAGE_LABELS) as Language[]).map((code) => (
                <option key={code} value={code}>
                  {LANGUAGE_LABELS[code]}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            className="theme-toggle-btn"
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
            <span className="theme-toggle-label">{theme === 'light' ? t.dark : t.light}</span>
          </button>
        </div>
      </header>

      <main className="main-container">
        {view === 'patient' ? <PatientDashboard /> : <CaretakerPortal />}
      </main>
    </div>
  );
};

export function App() {
  return (
    <CarePulseProvider>
      <AppShell />
    </CarePulseProvider>
  );
}

export default App;
