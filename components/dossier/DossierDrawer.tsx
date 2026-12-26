'use client';

import { useEffect, useState, useMemo, useRef, useCallback, type ReactNode } from 'react';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { MarkdownContent } from '@/components/ui/MarkdownContent';
import { AudioTourPlayer } from './AudioTourPlayer';
import { MapViewer } from './MapViewer';
import { ThinkingReasoning } from '@/components/agent/ThinkingReasoning';
import { WebSearch } from '@/components/agent/WebSearch';
import { TodoList } from '@/components/agent/TodoList';
import { InlineCitations } from '@/components/agent/InlineCitations';
import { exportDossierMarkdown, copyTextToClipboard } from '@/lib/utils/export';
import {
  XIcon, ArrowSquareOutIcon as ExternalLink, CompassIcon as Compass,
  StackIcon as Layers, ArrowsOutSimpleIcon, ArrowsInSimpleIcon, ClockIcon as Clock,
  SpinnerGapIcon as Loader2, CopyIcon, CheckIcon, MinusIcon, BookOpenIcon as BookOpen,
} from '@phosphor-icons/react';
import { useFocusTrap } from '@/components/ui/useFocusTrap';

function SectionHeader({ title, icon }: { title: string; icon?: ReactNode }) {
  return (
    <div className="font-sans text-base font-semibold border-b border-neutral-200 pb-2 flex items-center justify-between">
      <span>{title}</span>
      {icon}
    </div>
  );
}

export function DossierDrawer() {
  const isDossierOpen = useMindMapStore(s => s.isDossierOpen);
  const activeDossier = useMindMapStore(s => s.activeDossier);
  const isDossierLoading = useMindMapStore(s => s.isDossierLoading);
  const closeDossier = useMindMapStore(s => s.closeDossier);
  const startResearch = useMindMapStore(s => s.startResearch);
  const isResearching = useMindMapStore(s => s.isResearching);
  const researchError = useMindMapStore(s => s.researchError);
  const openDossier = useMindMapStore(s => s.openDossier);
  const hasFullStory = useMindMapStore(s => !!(s.activeDossier && s.dossiersByNodeId[s.activeDossier.nodeId]));
  const currentTopic = useMindMapStore(s => s.currentTopic);
  const planSteps = useMindMapStore(s => s.planSteps);
  const thoughts = useMindMapStore(s => s.thoughts);
  const toolCalls = useMindMapStore(s => s.toolCalls);
  const sources = useMindMapStore(s => s.sources);
  const workstationTab = useMindMapStore(s => s.workstationTab);
  const setWorkstationTab = useMindMapStore(s => s.setWorkstationTab);
  const selectedModelId = useMindMapStore(s => s.selectedModelId);
  const availableModels = useMindMapStore(s => s.availableModels);
  const activeModel = availableModels.find(m => m.id === selectedModelId);
  const activeModelLabel = activeModel ? `${activeModel.name} · ${activeModel.provider_label}` : selectedModelId;

  const [isMinimized, setIsMinimized] = useState(false);
  const [isMagazineMode, setIsMagazineMode] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Copy-as-Markdown button state. 'copied' flashes for 1.5s; 'manual'
  // means the clipboard API failed and the user should copy by hand.
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'manual'>('idle');
  const copyTimerRef = useRef<number | undefined>(undefined);
  const handleCopyStory = useCallback(async () => {
    if (!activeDossier) return;
    clearTimeout(copyTimerRef.current);
    const ok = await copyTextToClipboard(exportDossierMarkdown(activeDossier));
    if (ok) {
      setCopyState('copied');
      copyTimerRef.current = window.setTimeout(() => setCopyState('idle'), 1500);
    } else {
      setCopyState('manual');
    }
  }, [activeDossier]);

  const completedStepsCount = planSteps.filter(s => s.status === 'done').length;

  const wordCount = useMemo(() => {
    if (!activeDossier) return 0;
    const fullText = [
      activeDossier.coreThesis || '',
      activeDossier.abstract || '',
      activeDossier.wowFact || '',
      ...(activeDossier.mechanisms?.map(m => `${m.title} ${m.explanation}`) || []),
      ...(activeDossier.timeline?.map(t => `${t.headline} ${t.description}`) || []),
    ].join(' ');
    return fullText.trim().split(/\s+/).filter(Boolean).length;
  }, [activeDossier]);

  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 220));

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const progress = el.scrollHeight - el.clientHeight > 0 
      ? (el.scrollTop / (el.scrollHeight - el.clientHeight)) * 100 
      : 0;
    setScrollProgress(progress);
  };

  const reader = useFocusTrap<HTMLDivElement>(isMagazineMode && isDossierOpen);
  useEffect(() => {
    setScrollProgress(0);
    setIsMinimized(false);
    setCopyState('idle');
    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
    return () => clearTimeout(copyTimerRef.current);
  }, [activeDossier?.nodeId, workstationTab]);

  if (!isDossierOpen) return null;

  if (isMinimized) {
    return (
      <button className="reader-rail" onClick={() => setIsMinimized(false)} aria-label="Restore reader">
        <BookOpen size={20} />
        <span className="truncate">{activeDossier?.title || currentTopic || 'Story'}</span>
      </button>
    );
  }

  const isPreview = !!activeDossier && !hasFullStory && !activeDossier.coreThesis;
  const storySources = activeDossier?.sources?.length ? activeDossier.sources : sources;

  return (
    <div
      ref={reader}
      className={'story-reader' + (isMagazineMode ? ' fullscreen' : '')}
      role={isMagazineMode ? 'dialog' : 'region'}
      aria-modal={isMagazineMode || undefined}
      aria-label="Story reader"
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          if (isMagazineMode) setIsMagazineMode(false);
          else closeDossier();
        }
      }}
    >
      <div className="relative flex shrink-0 items-center justify-between gap-1 border-b border-neutral-200 px-2 py-1.5">
        <div className="flex min-w-0 items-center gap-3 pl-2">
          <button className="text-button" aria-pressed={workstationTab === 'monograph'} onClick={() => setWorkstationTab('monograph')}>
            Story {isDossierLoading && <Loader2 size={15} className="animate-spin" />}
          </button>
          <button className="text-button" aria-pressed={workstationTab === 'agent'} onClick={() => setWorkstationTab('agent')}>
            {isResearching && <Loader2 size={15} className="animate-spin" />}
            {isResearching || planSteps.length ? 'Sources & steps' : 'Sources'}
          </button>
        </div>
        <div className="flex">
          {activeDossier && (
            <button onClick={handleCopyStory} className="icon-button" title="Copy story as Markdown" aria-label={copyState === 'copied' ? 'Copied' : 'Copy story'}>
              {copyState === 'copied' ? <CheckIcon size={18} /> : <CopyIcon size={18} />}
            </button>
          )}
          <button onClick={() => setIsMagazineMode(!isMagazineMode)} className="icon-button hidden md:inline-flex" title="Toggle reader mode" aria-label="Toggle reader mode">
            {isMagazineMode ? <ArrowsInSimpleIcon size={18} /> : <ArrowsOutSimpleIcon size={18} />}
          </button>
          {!isMagazineMode && (
            <button className="icon-button hidden md:inline-flex" onClick={() => setIsMinimized(true)} aria-label="Minimize reader" title="Minimize reader"><MinusIcon size={18} /></button>
          )}
          <button className="icon-button" onClick={closeDossier} aria-label="Close reader" title="Close reader"><XIcon size={19} /></button>
        </div>
        <div className="absolute inset-x-0 bottom-0 h-px origin-left bg-black" style={{ transform: 'scaleX(' + scrollProgress / 100 + ')' }} />
      </div>
      {copyState === 'manual' && <p role="alert" className="px-5 py-2 text-sm">Copy failed. Select the text to copy it manually.</p>}
      {researchError && (
        <div role="alert" className="flex items-center gap-4 bg-neutral-100 px-5 py-3 text-sm">
          <p>{researchError}</p>
          <button className="text-button" onClick={() => useMindMapStore.setState({ researchError: null })}>Dismiss</button>
        </div>
      )}
      {/* Tab 1: Monograph Document View */}
      {workstationTab === 'monograph' && (
        <div 
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="flex-1 overflow-y-auto p-5 sm:p-6 md:p-8 space-y-7 custom-scrollbar select-text"
        >
          <div className={isMagazineMode ? "max-w-3xl mx-auto space-y-8 py-4 md:py-8" : "space-y-7"}>
          {activeDossier ? (
            <>
              {/* Title Block */}
              <div className="space-y-2">
                <div className="flex justify-between gap-3 text-sm text-neutral-600">
                  <span>{activeDossier.category || 'Topic'}</span>
                  {!isPreview && wordCount > 0 && <span>{readingTimeMinutes} min read</span>}
                </div>
                <h2 className="font-serif text-3xl md:text-4xl font-bold tracking-tight text-black leading-tight [overflow-wrap:anywhere]">
                  {activeDossier.title.replaceAll('*', '')}
                </h2>
                {activeDossier.tagline && (
                  <p className="font-serif italic text-base text-neutral-700 pt-0.5">
                    {activeDossier.tagline}
                  </p>
                )}
              </div>

              {/* Audio Tour Player */}
              {activeDossier.audioTourScript && (
                <AudioTourPlayer
                  script={activeDossier.audioTourScript}
                  topicTitle={activeDossier.title}
                />
              )}

              {/* Did You Know Fact */}
              {activeDossier.wowFact && (
                <div className="p-3.5 border-l-4 border-black bg-neutral-50 space-y-1">
                  <div className="font-body text-base text-black leading-relaxed italic">
                    <MarkdownContent content={activeDossier.wowFact} sources={activeDossier.sources} />
                  </div>
                </div>
              )}

              {/* Core Thesis / Overview */}
              {activeDossier.coreThesis && (
                <div className="space-y-2">
                  <SectionHeader title="Overview" />
                  <div className="font-body text-base text-neutral-800 leading-relaxed space-y-2">
                    <MarkdownContent content={activeDossier.coreThesis} sources={activeDossier.sources} />
                  </div>
                </div>
              )}

              {/* Summary & Context */}
              {activeDossier.abstract && (
                <div className="space-y-2">
                  {!isPreview && <SectionHeader title="Context" />}
                  <div className="font-body text-base text-neutral-700 leading-relaxed">
                    <MarkdownContent content={activeDossier.abstract} sources={activeDossier.sources} />
                  </div>
                </div>
              )}

              {isPreview && !isDossierLoading && (
                <p className="text-sm leading-relaxed text-neutral-600" role="status">
                  Only the map summary is available.{' '}
                  <button className="underline underline-offset-4" onClick={() => openDossier(activeDossier.nodeId)}>Retry full story</button>
                </p>
              )}

              {/* Key Concepts */}
              {activeDossier.mechanisms && activeDossier.mechanisms.length > 0 && (
                <div className="space-y-3">
                  <SectionHeader title="Key Concepts" icon={<Layers className="w-3.5 h-3.5" />} />
                  <div className="space-y-3">
                    {activeDossier.mechanisms.map((mech, idx) => (
                      <div key={idx} className="p-4 border border-black space-y-2 bg-white">
                        <h4 className="font-serif text-base font-bold text-black">
                          {mech.title}
                        </h4>
                        <div className="font-body text-base text-neutral-700 leading-relaxed">
                          <MarkdownContent content={mech.explanation} sources={activeDossier.sources} />
                        </div>
                        {mech.bulletPoints && mech.bulletPoints.length > 0 && (
                          <ul className="list-disc list-inside pt-2 space-y-1 font-body text-base text-neutral-600 border-t border-neutral-200">
                            {mech.bulletPoints.map((bp, bIdx) => (
                              <li key={bIdx}>{bp}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Chronological Timeline */}
              {activeDossier.timeline && activeDossier.timeline.length > 0 && (
                <div className="space-y-3">
                  <SectionHeader title="Timeline" icon={<Clock className="w-3.5 h-3.5" />} />
                  <div className="border-l-2 border-black pl-4 ml-1 space-y-3">
                    {activeDossier.timeline.map((evt, idx) => (
                      <div key={idx} className="relative space-y-1">
                        <div className="font-sans text-sm font-bold text-black uppercase">
                          [{evt.date}] — {evt.headline}
                        </div>
                        <div className="font-body text-base text-neutral-700 leading-relaxed">
                          <MarkdownContent content={evt.description} sources={activeDossier.sources} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Geographic & Historical Epicenter Map */}
              {activeDossier.geography && (
                <MapViewer geography={activeDossier.geography} />
              )}

              {!!activeDossier.rabbitHoles?.length && (
                <div>
                  <SectionHeader title="Related topics" icon={<Compass size={18} />} />
                  <div className="divide-y divide-neutral-200">
                    {activeDossier.rabbitHoles.map((rh, idx) => (
                      <button
                        key={idx}
                        onClick={() => startResearch(
                          rh.title,
                          rh.affinityCategory || activeDossier.category,
                          activeDossier.nodeId,
                          activeDossier.abstract || activeDossier.coreThesis,
                          rh.teaser || rh.title
                        )}
                        className="group block w-full py-4 text-left"
                      >
                        <span className="block font-serif text-lg font-semibold leading-snug group-hover:underline">{rh.title}</span>
                        {rh.teaser && <span className="mt-1 block font-body text-base leading-relaxed text-neutral-600">{rh.teaser}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Source Citations */}
              {activeDossier.sources && activeDossier.sources.length > 0 && (
                <div className="space-y-2.5 pt-4 border-t-2 border-black">
                  <SectionHeader title={`Sources (${activeDossier.sources.length})`} />
                  <div className="space-y-1 font-sans text-sm">
                    {activeDossier.sources.map((src, idx) => (
                      <a
                        key={idx}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 border border-neutral-200 hover:border-black flex items-center justify-between text-neutral-700 hover:text-black transition-colors min-h-[44px]"
                      >
                        <span className="truncate pr-2">[{idx + 1}] {src.title}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Deep-Dive Action */}
              <div className="pt-2">
                <button
                  onClick={() => {
                    startResearch(
                      activeDossier.title,
                      activeDossier.category,
                      activeDossier.nodeId,
                      activeDossier.abstract || activeDossier.coreThesis,
                      activeDossier.tagline || activeDossier.wowFact || `More about ${activeDossier.title}`
                    );
                  }}
                  className="w-full py-3 bg-black hover:bg-white text-white hover:text-black border-2 border-black font-sans text-xs font-bold transition-colors duration-100 flex items-center justify-center gap-1.5"
                >
                  <span>Dig deeper →</span>
                </button>
              </div>
            </>
          ) : (
            isDossierLoading ? (
              <div className="space-y-5 animate-pulse-block" aria-busy="true">
                <div className="space-y-3">
                  <div className="w-40 h-5 bg-neutral-200 border border-black" />
                  <div className="w-3/4 h-9 bg-neutral-200 border border-black" />
                  <div className="w-1/2 h-4 bg-neutral-200 border border-black" />
                </div>
                <div className="w-full h-24 bg-neutral-100 border-2 border-black" />
                <div className="w-full h-3.5 bg-neutral-200 border border-black" />
                <div className="w-11/12 h-3.5 bg-neutral-200 border border-black" />
                <div className="w-4/5 h-3.5 bg-neutral-200 border border-black" />
                <div className="w-full h-2.5 bg-neutral-200 border border-black" />
                <div className="w-3/4 h-2.5 bg-neutral-200 border border-black" />
                <div className="w-2/3 h-2.5 bg-neutral-200 border border-black" />
              </div>
            ) : (
              <div className="text-center py-20 font-sans text-xs text-neutral-600 space-y-3">
                <p>Select a topic on the map to read its story.</p>
                {isResearching && (
                  <button
                    onClick={() => setWorkstationTab('agent')}
                    className="px-4 py-2 bg-black text-white font-sans text-xs font-bold hover:bg-neutral-800"
                  >
                    View research progress →
                  </button>
                )}
              </div>
            )
          )}
          </div>
        </div>
      )}

      {/* Tab 2: Agent Activity Stream View */}
      {workstationTab === 'agent' && (
        <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-4 custom-scrollbar select-text">

          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-semibold leading-tight [overflow-wrap:anywhere]">
              {isResearching ? currentTopic : activeDossier?.title || currentTopic}
            </h2>
            {isResearching && <p role="status" className="text-sm">Research in progress…</p>}
            {!isResearching && !storySources.length && (
              <p className="text-sm text-neutral-600">No sources are attached to this summary.</p>
            )}
            {!isResearching && activeDossier && (
              <button className="text-button" onClick={() => setWorkstationTab('monograph')}>
                <BookOpen size={18} /> {isPreview ? 'Read summary' : 'Read story'}
              </button>
            )}
          </div>
          {/* Plan Phases (Cursor-style todo) */}
          {planSteps.length > 0 && <TodoList steps={planSteps} />}

          {/* Thinking Trace */}
          {thoughts.length > 0 && (
            <ThinkingReasoning
              lines={thoughts.map(t => t.text)}
              active={isResearching}
              doneLabel={`Thought for ${completedStepsCount > 0 ? `${completedStepsCount} phases` : `${thoughts.length} steps`}`}
            />
          )}

          {/* Web Search Queries & Discovered Sources */}
          {toolCalls.length > 0 ? (
            toolCalls
              .filter((tc, idx, arr) => tc.query && arr.findIndex(t => t.query === tc.query) === idx)
              .map((tc, idx) => (
                <WebSearch
                  key={tc.id || idx}
                  query={tc.query || currentTopic || 'topic'}
                  sources={sources}
                  active={tc.status === 'running' && isResearching}
                />
              ))
          ) : (
            sources.length > 0 && (
              <WebSearch
                query={currentTopic || 'topic'}
                sources={sources}
                active={isResearching}
              />
            )
          )}

          {/* Discovered Citations */}
          {storySources.length > 0 && !isResearching && (
            <div className="space-y-2 pt-1">
              <InlineCitations sources={storySources} />
            </div>
          )}

          {/* Model Attribution Footer */}
          {activeModelLabel && (isResearching || planSteps.length > 0) && (
            <div className="pt-2.5 border-t border-neutral-200 flex items-center justify-between font-sans text-sm text-neutral-600 select-none">
              <span className="font-bold text-black">Model</span>
              <span className="font-medium text-neutral-600">{activeModelLabel}</span>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
