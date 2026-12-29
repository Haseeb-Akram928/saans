import type { LatestResponse, StationReading } from '@saans/core';
import { useCallback, useEffect, useState } from 'react';
import { fetchLatest, fetchStations } from './api';
import { AqiMap } from './components/AqiMap';
import { CityCard } from './components/CityCard';
import { CityList } from './components/CityList';
import { Legend } from './components/Legend';
import { StationList, stationsInCity } from './components/StationList';
import { strings, type Lang } from './i18n';
import { pickCity, readUrlState, withUrlState } from './url-state';

const REFRESH_MS = 10 * 60_000;
const REPO_URL = 'https://github.com/Haseeb-Akram928/saans';
const LANG_KEY = 'saans:lang';

function initialLang(): Lang {
  const fromUrl = readUrlState(window.location.search).lang;
  if (fromUrl) return fromUrl;
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'ur') return saved;
  } catch {
    // storage can be unavailable (private mode); fall through
  }
  return navigator.language.startsWith('ur') ? 'ur' : 'en';
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: LatestResponse };

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [state, setState] = useState<State>({ status: 'loading' });
  const [stations, setStations] = useState<StationReading[]>([]);
  // Seeded from ?city=, checked against the readings once they load.
  const [selectedId, setSelectedId] = useState<string | null>(() => readUrlState(window.location.search).city);
  const t = strings(lang);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await fetchLatest(signal);
      setState({ status: 'ready', data });
      setSelectedId((current) => pickCity(data.readings, current));
    } catch (error) {
      if (signal?.aborted) return;
      setState((prev) =>
        // Keep showing stale data on a failed background refresh.
        prev.status === 'ready' ? prev : { status: 'error', message: String(error) },
      );
    }
  }, []);

  // Stations are an extra: if they fail to load, the city view works without them.
  const loadStations = useCallback(async (signal?: AbortSignal) => {
    try {
      setStations((await fetchStations(signal)).readings);
    } catch {
      // Keep what we have, like a failed background refresh of the cities.
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    void loadStations(controller.signal);
    const timer = setInterval(() => {
      void load();
      void loadStations();
    }, REFRESH_MS);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [load, loadStations]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
    document.title = lang === 'ur' ? 'سانس · پاکستان میں ہوا کا معیار' : 'Saans · Pakistan Air Quality';
  }, [lang]);

  // Keep the URL shareable. Wait for data so an unknown ?city= is replaced, not kept.
  const ready = state.status === 'ready';
  useEffect(() => {
    if (!ready) return;
    const next = withUrlState(window.location.href, { city: selectedId, lang });
    if (next !== window.location.href) window.history.replaceState(window.history.state, '', next);
  }, [ready, selectedId, lang]);

  // Saved only on an explicit switch, so opening a ?lang= link doesn't change the reader's preference.
  const toggleLang = () => {
    const next: Lang = lang === 'en' ? 'ur' : 'en';
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // storage can be unavailable (private mode)
    }
  };

  const readings = state.status === 'ready' ? state.data.readings : [];
  const selected = readings.find((r) => r.city.id === selectedId);
  const source = state.status === 'ready' ? state.data.sources[0] : undefined;

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <svg className="brand-mark" viewBox="0 0 32 32" aria-hidden="true">
            <path d="M5 11c4 0 4-3 8-3s4 3 8 3 4-3 6-3M5 17c4 0 4-3 8-3s4 3 8 3 4-3 6-3M5 23c4 0 4-3 8-3s4 3 8 3 4-3 6-3" />
          </svg>
          <div>
            <h1 className="brand-name">{t.brand}</h1>
            <p className="brand-tagline">{t.tagline}</p>
          </div>
        </div>
        <button type="button" className="lang-toggle" onClick={toggleLang}>
          {t.switchLang}
        </button>
      </header>

      <main className="layout">
        <div className="map-wrap">
          <AqiMap readings={readings} selectedId={selectedId} onSelect={setSelectedId} lang={lang} />
          <Legend lang={lang} title={t.legend} />
        </div>

        <aside className="sidebar">
          {state.status === 'loading' && <p className="status">{t.loading}</p>}
          {state.status === 'error' && (
            <div className="status status-error">
              <p>{t.error}</p>
              <button type="button" className="button" onClick={() => void load()}>
                {t.retry}
              </button>
            </div>
          )}
          {state.status === 'ready' && readings.length === 0 && <p className="status">{t.empty}</p>}
          {selected && <CityCard reading={selected} lang={lang} t={t} />}
          {selected && (
            <StationList
              // Starts collapsed again for each city.
              key={selected.city.id}
              city={selected.city}
              readings={stationsInCity(stations, selected.city.id)}
              lang={lang}
              t={t}
            />
          )}
          {readings.length > 0 && (
            <CityList
              readings={readings}
              selectedId={selectedId}
              onSelect={setSelectedId}
              lang={lang}
              title={t.ranking}
            />
          )}
        </aside>
      </main>

      <footer className="footer small muted">
        <p>
          {t.dataNote}
          {source && (
            <>
              {' '}
              <a href={source.url} target="_blank" rel="noreferrer">
                {source.attribution}
              </a>
            </>
          )}
        </p>
        <p>
          <a href={REPO_URL} target="_blank" rel="noreferrer">
            {t.openSource}
          </a>
          {' · '}
          <a href={`${REPO_URL}#api`} target="_blank" rel="noreferrer">
            {t.api}
          </a>
        </p>
      </footer>
    </div>
  );
}
