import React, { useState, useCallback } from 'react';
import { Dashboard } from './pages/Dashboard';
import { EdaExplorer } from './pages/EdaExplorer';
import { GamesBrowser } from './pages/GamesBrowser';
import { PipelinePage } from './pages/PipelinePage';
import { PredictPlaceholderPage } from './pages/PredictPlaceholderPage';
import { SoundControl } from './components/SoundControl';
import { useSound } from './context/SoundContext';
import {
  LayoutDashboard,
  BarChart3,
  Gamepad2,
  GitBranch,
  Sparkles,
  ExternalLink,
} from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const { playTabNavigation } = useSound();

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'eda', label: 'EDA Explorer', icon: BarChart3 },
    { id: 'games', label: 'Games Browser', icon: Gamepad2 },
    { id: 'pipeline', label: 'ETL Pipeline', icon: GitBranch },
    { id: 'predict', label: 'Predict (Stage 2)', icon: Sparkles },
  ];

  const handleSelectTab = useCallback(
    (tabId: string) => {
      if (tabId === activeTab) return;
      setActiveTab(tabId);
      playTabNavigation(tabId);
    },
    [activeTab, playTabNavigation]
  );

  return (
    <div className="app-shell">
      {/* Top Navigation Bar */}
      <header className="app-navbar">
        <div className="app-navbar-inner">
          {/* Logo & Project Title */}
          <button
            type="button"
            onClick={() => handleSelectTab('dashboard')}
            className="flex items-center gap-3 text-left focus:outline-none group"
          >
            <div className="brand-mark">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div>
              <span className="brand-title">Steam Predictor</span>
              <span className="brand-subtitle">Stage 1 · ETL + EDA</span>
            </div>
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1.5" aria-label="Primary navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`nav-tab ${isActive ? 'nav-tab-active' : ''}`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Sound Control & API Docs */}
          <div className="flex items-center gap-2">
            <SoundControl />
            <a
              href="http://localhost:8000/docs"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex em-btn-secondary"
            >
              OpenAPI Docs <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Mobile Navigation Strip */}
        <nav className="mobile-nav-strip" aria-label="Mobile navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`mobile-nav-tab ${isActive ? 'mobile-nav-tab-active' : ''}`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Page Body */}
      <main className="app-main">
        {activeTab === 'dashboard' && <Dashboard onNavigate={handleSelectTab} />}
        {activeTab === 'eda' && <EdaExplorer />}
        {activeTab === 'games' && <GamesBrowser />}
        {activeTab === 'pipeline' && <PipelinePage />}
        {activeTab === 'predict' && <PredictPlaceholderPage />}
      </main>

      {/* Footer */}
      <footer className="app-footer">
        Steam Game Popularity Predictor &bull; Emerald Tech Analytics &bull; Stage 1 of 3 (ETL + EDA)
      </footer>
    </div>
  );
}
