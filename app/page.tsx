'use client';

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRightIcon, BookOpenIcon, BookmarksIcon, DotsThreeIcon, KeyboardIcon,
  MagnifyingGlassIcon, PlusIcon, ShareFatIcon, ShuffleIcon, XIcon,
} from '@phosphor-icons/react';
import { UserMenu } from '@/components/auth/UserMenu';
import { MyMindMapsDrawer } from '@/components/library/MyMindMapsDrawer';
import { ShareModal } from '@/components/share/ShareModal';
import { ModelSelector } from '@/components/model/ModelSelector';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { FALLBACK_HUB_TOPICS } from '@/lib/data/fallback-hubs';
import { CATEGORIES } from '@/types';
import { Modal } from '@/components/ui/Modal';
import LandingState, { ResearchForm } from '@/components/canvas/LandingState';

const KnowledgeCanvas = dynamic(
  () => import('@/components/canvas/KnowledgeCanvas').then(m => m.KnowledgeCanvas),
  { ssr: false },
);
const ChatComposer = dynamic(() => import('@/components/activity/ChatComposer').then(m => m.ChatComposer));
const HubBrowser = dynamic(() => import('@/components/browse/HubBrowser').then(m => m.HubBrowser));
const DossierDrawer = dynamic(
  () => import('@/components/dossier/DossierDrawer').then(m => m.DossierDrawer),
  { ssr: false },
);

type Panel = 'browse' | 'library' | 'share' | 'search' | 'keys' | 'menu' | null;

const shortcuts = [
  ['Search topics', '⌘ K / Ctrl K'],
  ['Focus search', '/'],
  ['Surprise me', 'S'],
  ['Browse topics', 'B'],
  ['Your library', 'L'],
  ['Science, history, math, technology, philosophy', '1 – 5'],
  ['Keyboard shortcuts', '?'],
  ['Close current view', 'Esc'],
];

export default function Home() {
  const fetchHubs = useMindMapStore(s => s.fetchPrecomputedHubs);
  const fetchModels = useMindMapStore(s => s.fetchAvailableModels);
  const restore = useMindMapStore(s => s.restoreSessionFromLocalStorage);
  const isResearching = useMindMapStore(s => s.isResearching);
  const isLoadingHub = useMindMapStore(s => s.isLoadingHub);
  const resetCanvas = useMindMapStore(s => s.resetCanvas);
  const nodes = useMindMapStore(s => s.nodes);
  const hasNewDossier = useMindMapStore(s => s.hasNewDossier);
  const isDossierOpen = useMindMapStore(s => s.isDossierOpen);
  const openDossier = useMindMapStore(s => s.openDossier);
  const closeDossier = useMindMapStore(s => s.closeDossier);
  const dismissNewDossierAlert = useMindMapStore(s => s.dismissNewDossierAlert);
  const lastResearchedNodeId = useMindMapStore(s => s.lastResearchedNodeId);
  const selectedNodeId = useMindMapStore(s => s.selectedNodeId);
  const error = useMindMapStore(s => s.researchError);
  const [panel, setPanel] = useState<Panel>(null);
  const [category, setCategory] = useState('');
  const [query, setQuery] = useState('');
  const hasMap = nodes.length > 0;
  const inWorkspace = hasMap || isResearching;
  const targetId = selectedNodeId || lastResearchedNodeId || nodes[0]?.id;
  const close = () => setPanel(null);

  useEffect(() => {
    void fetchHubs();
    void fetchModels();
    const syncLocation = () => {
      close();
      const topic = new URLSearchParams(window.location.search).get('topic');
      setQuery(topic || '');
      if (topic) restore();
      else resetCanvas(false);
    };
    restore();
    setQuery(new URLSearchParams(window.location.search).get('topic') || '');
    window.addEventListener('popstate', syncLocation);
    return () => window.removeEventListener('popstate', syncLocation);
  }, [fetchHubs, fetchModels, restore, resetCanvas]);

  const browse = useCallback((subject = '') => {
    setCategory(subject);
    setPanel('browse');
  }, []);

  const openTopic = useCallback((topic: string, subject?: string, id?: string) => {
    const state = useMindMapStore.getState();
    if (!topic.trim() || state.isLoadingHub) return;
    setQuery(topic);
    close();
    const hubId = id || state.precomputedHubs.find(h => h.topic.toLowerCase() === topic.toLowerCase())?.id;
    if (hubId) void state.loadPrecomputedHub(hubId);
    else state.startResearch(topic, subject || 'General');
  }, []);

  const surprise = useCallback(() => {
    const { precomputedHubs } = useMindMapStore.getState();
    const topics = precomputedHubs.length ? precomputedHubs : FALLBACK_HUB_TOPICS;
    const pick = topics[Math.floor(Math.random() * topics.length)];
    openTopic(pick.topic, pick.category);
  }, [openTopic]);

  const search = useCallback(() => {
    if (inWorkspace) {
      if (!error) setQuery('');
      setPanel('search');
    } else {
      const input = document.getElementById('topic-query') as HTMLInputElement | null;
      input?.focus();
      input?.select();
    }
  }, [inWorkspace, error]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.repeat || panel || document.querySelector('dialog[open]')) return;
      const target = e.target as HTMLElement;
      if (target.matches('input, textarea, select') || target.isContentEditable) {
        if (e.key === 'Escape' && target.id === 'topic-query') target.blur();
        return;
      }
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'k') {
        e.preventDefault();
        search();
      } else if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        if (key === '/') { e.preventDefault(); search(); }
        else if (key === '?') setPanel('keys');
        else if (key === 'escape') {
          if (isDossierOpen) closeDossier();
          else useMindMapStore.getState().selectNode(null);
        } else if (key === 's') surprise();
        else if (key === 'b') browse();
        else if (key === 'l') setPanel('library');
        else if (/^[1-5]$/.test(key)) browse(CATEGORIES[Number(key) - 1]);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, isDossierOpen, closeDossier, search, surprise, browse]);

  function goHome() {
    close();
    setQuery('');
    resetCanvas();
  }

  function changeQuery(value: string) {
    setQuery(value);
    if (error) useMindMapStore.setState({ researchError: null });
  }

  return (
    <main className={'app-shell font-sans ' + (inWorkspace ? 'workspace' : '')}>
      <header className="masthead">
        <button className="wordmark" onClick={goHome} aria-label="TDILEARNED home">
          <span>TDI</span>Learned
        </button>

        <nav className="flex min-w-0 items-center gap-1 sm:gap-4" aria-label="Main">
          {inWorkspace && (
            <>
              <button onClick={search} className="nav-button" aria-label="Search topics">
                <MagnifyingGlassIcon size={20} /><span className="hidden lg:inline">Search</span>
              </button>
              <button onClick={() => browse()} className="text-button hidden md:inline-flex">Topics</button>
            </>
          )}
          <button onClick={() => setPanel('library')} className="nav-button" aria-label="Library">
            <BookmarksIcon size={19} /><span className={inWorkspace ? 'hidden lg:inline' : ''}>Library</span>
          </button>
          {hasMap && (
            <button onClick={() => setPanel('share')} className="nav-button" aria-label="Share and export">
              <ShareFatIcon size={20} /><span className="hidden lg:inline">Share</span>
            </button>
          )}
          <button className="icon-button hidden md:inline-flex" onClick={() => setPanel('keys')} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">
            <KeyboardIcon size={20} />
          </button>
          <button className="icon-button md:hidden" onClick={() => setPanel('menu')} aria-label="Open menu">
            <DotsThreeIcon size={25} weight="bold" />
          </button>
          <div className="hidden md:block"><UserMenu onOpenLibrary={() => setPanel('library')} /></div>
        </nav>
      </header>

      {!inWorkspace ? (
        <LandingState query={query} onChange={changeQuery} onOpen={openTopic} onBrowse={browse} onSurprise={surprise} />
      ) : (
        <div className="map-layout">
          <section className="map-column" aria-label="Mind map">
            <h1 className="sr-only">{String(nodes[0]?.data.title || query || 'Research map')}</h1>
            <KnowledgeCanvas />
            {hasMap && <ChatComposer />}
            {isLoadingHub && <div role="status" className="map-notice">Opening map…</div>}
            {error && !isDossierOpen && (
              <div role="alert" className="map-notice">
                {error}
                <button aria-label="Dismiss error" className="icon-button" onClick={() => useMindMapStore.setState({ researchError: null })}><XIcon size={18} /></button>
              </div>
            )}
            {hasNewDossier && !isDossierOpen && lastResearchedNodeId && (
              <div role="status" className="map-notice">
                <button className="text-button" onClick={() => openDossier(lastResearchedNodeId)}>Read new story <ArrowRightIcon size={16} /></button>
                <button aria-label="Dismiss new story" className="icon-button" onClick={dismissNewDossierAlert}><XIcon size={18} /></button>
              </div>
            )}
          </section>
          {isDossierOpen && <DossierDrawer />}
        </div>
      )}

      {hasMap && (
        <nav aria-label="Map navigation" className="map-navigation md:hidden">
          <button className="text-button" onClick={() => browse()}><BookOpenIcon size={18} /> Topics</button>
          <button className="text-button" onClick={surprise}><ShuffleIcon size={18} /> Surprise me</button>
          <button className="text-button" onClick={() => openDossier(targetId)}>Read story <ArrowRightIcon size={17} /></button>
        </nav>
      )}

      <Modal open={panel === 'search'} onClose={close} label="Search any topic" closeLabel="Close search" maxWidth="max-w-2xl">
        <ResearchForm query={query} onChange={changeQuery} onOpen={openTopic} />
      </Modal>
      <Modal open={panel === 'keys'} onClose={close} label="Keyboard shortcuts" closeLabel="Close shortcuts" maxWidth="max-w-md">
        <dl className="divide-y divide-neutral-200">
          {shortcuts.map(([description, key]) => (
            <div key={key} className="flex min-h-11 items-center justify-between gap-5 py-2 text-sm">
              <dt>{description}</dt>
              <dd><kbd className="whitespace-nowrap bg-neutral-100 px-2 py-1 font-sans font-medium">{key}</kbd></dd>
            </div>
          ))}
        </dl>
      </Modal>
      <Modal open={panel === 'menu'} onClose={close} label="Menu" maxWidth="max-w-sm">
        <div className="flex flex-col items-start gap-1">
          {inWorkspace && <button className="text-button" onClick={goHome}><PlusIcon size={18} /> New map</button>}
          <button className="text-button" onClick={() => setPanel('keys')}><KeyboardIcon size={18} /> Keyboard shortcuts</button>
          <ModelSelector />
          <UserMenu onOpenLibrary={() => setPanel('library')} />
        </div>
      </Modal>
      {panel === 'browse' && <HubBrowser initialCategory={category} onClose={close} onOpen={openTopic} />}
      {panel === 'library' && <MyMindMapsDrawer isOpen onClose={close} onBrowseTopics={() => browse()} />}
      {panel === 'share' && <ShareModal isOpen onClose={close} />}
    </main>
  );
}
