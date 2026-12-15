import { useEffect, useState } from 'react';
import { Navbar, type ActivePage } from './components/Navbar';
import { ChatbotModal } from './components/ChatbotModal';
import { HomePage } from './pages/HomePage';
import { TransportationPage } from './pages/TransportationPage';
import { RoutesPage } from './pages/RoutesPage';
import { MunicipalitiesPage } from './pages/MunicipalitiesPage';
import { AboutPage } from './pages/AboutPage';
import type { LanguageCode } from './types/database';
import { routeDetailFromSearch, routeQueryFromSearch } from './services/routeUrlState';

const LANG_STORAGE_KEY = 'antique_transit_language_v1';

export default function App() {
  const [activePage, setActivePage] = useState<ActivePage>(() =>
    Boolean(
      routeQueryFromSearch(window.location.search) ||
        routeDetailFromSearch(window.location.search)
    )
      ? 'routes'
      : 'home'
  );
  const [selectedMunicipalityId, setSelectedMunicipalityId] = useState<
    string | null
  >(null);
  const [chatbotOpen, setChatbotOpen] = useState(false);
  const [initialChatPrompt, setInitialChatPrompt] = useState<string | null>(
    null
  );
  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'fil' || saved === 'kar') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  const handleNavigate = (page: ActivePage) => {
    setActivePage(page);
    if (page !== 'municipalities') {
      setSelectedMunicipalityId(null);
    }
  };

  const handleSelectMunicipality = (municipalityId: string) => {
    setSelectedMunicipalityId(municipalityId);
    setActivePage('municipalities');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenChatbot = (question?: string) => {
    if (question) {
      setInitialChatPrompt(question);
    }
    setChatbotOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        onOpenChatbot={() => handleOpenChatbot()}
      />

      <main className="flex-1">
        {activePage === 'home' && (
          <HomePage
            language={language}
            onOpenChatbot={handleOpenChatbot}
            onNavigate={handleNavigate}
            onSelectMunicipality={handleSelectMunicipality}
          />
        )}

        {activePage === 'transportation' && <TransportationPage />}

        {activePage === 'routes' && (
          <RoutesPage
            onOpenChatbotWithQuestion={(q) => handleOpenChatbot(q)}
          />
        )}

        {activePage === 'municipalities' && (
          <MunicipalitiesPage
            selectedMunicipalityId={selectedMunicipalityId}
            onSelectMunicipality={setSelectedMunicipalityId}
            language={language}
            onAskChatbot={(q) => handleOpenChatbot(q)}
          />
        )}

        {activePage === 'about' && <AboutPage />}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-8 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-sm font-bold text-sky-950">
              Antique Transportation Guide
            </p>
            <p className="mt-1">
              Multilingual FAQ Chatbot & Transportation Directory · 18
              Municipalities of Antique Province, Philippines
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-slate-600">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="cursor-pointer hover:text-sky-900"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('transportation')}
              className="cursor-pointer hover:text-sky-900"
            >
              Transportation
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('routes')}
              className="cursor-pointer hover:text-sky-900"
            >
              Routes
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('municipalities')}
              className="cursor-pointer hover:text-sky-900"
            >
              Municipalities
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('about')}
              className="cursor-pointer hover:text-sky-900"
            >
              About & Verification
            </button>
          </div>
        </div>
      </footer>

      <ChatbotModal
        isOpen={chatbotOpen}
        onClose={() => setChatbotOpen(false)}
        language={language}
        onChangeLanguage={setLanguage}
        initialPrompt={initialChatPrompt}
        onConsumedInitialPrompt={() => setInitialChatPrompt(null)}
      />
    </div>
  );
}
