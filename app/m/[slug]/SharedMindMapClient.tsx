'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { trackLaunchEvent } from '@/lib/metrics/launch-events';
import { KnowledgeCanvas } from '@/components/canvas/KnowledgeCanvas';
import { DossierDrawer } from '@/components/dossier/DossierDrawer';
import { ArrowLeftIcon as ArrowLeft, CopyIcon as Copy, CheckIcon as Check, SpinnerGapIcon as Loader2 } from '@phosphor-icons/react';
import { copyTextToClipboard } from '@/lib/utils/export';

export default function SharedMindMapClient() {
  const params = useParams();
  const slug = params?.slug as string;

  const loadMindMapBySlug = useMindMapStore(s => s.loadMindMapBySlug);
  const fetchPrecomputedHubs = useMindMapStore(s => s.fetchPrecomputedHubs);
  const nodes = useMindMapStore(s => s.nodes);
  const currentTopic = useMindMapStore(s => s.currentTopic);
  const isDossierOpen = useMindMapStore(s => s.isDossierOpen);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!slug) return;
    // Warm the hub catalog immediately so the saturation fallback can match
    // instantly when a cold visitor types their own topic.
    void fetchPrecomputedHubs();
    loadMindMapBySlug(slug).then((success) => {
      setLoading(false);
      if (!success) {
        setNotFound(true);
      } else {
        const ref = new URLSearchParams(window.location.search).get('ref');
        trackLaunchEvent('map_visit', { topic: currentTopic || slug, ref, onceKey: `visit:${slug}` });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, loadMindMapBySlug, fetchPrecomputedHubs]);

  const handleCopy = async () => {
    if (await copyTextToClipboard(window.location.href)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-white text-black">
        <div className="flex flex-col items-center gap-3 border-2 border-black p-8">
          <Loader2 className="w-6 h-6 animate-spin text-black" />
          <p className="font-mono text-xs uppercase tracking-widest text-black font-bold">
            Loading Shared Mindmap...
          </p>
        </div>
      </div>
    );
  }

  if (notFound || nodes.length === 0) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-white p-6 text-center">
        <div className="border-2 border-black p-8 max-w-md space-y-4">
          <div className="w-3 h-3 bg-black mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-black">
            Shared Mindmap Not Found
          </h1>
          <p className="font-body text-xs text-neutral-600 leading-relaxed">
            This mindmap link may have expired or is set to private by its author.
          </p>
          <div className="pt-2">
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-black text-white hover:bg-white hover:text-black border-2 border-black font-mono text-xs uppercase font-bold tracking-widest transition-colors duration-100"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Explore TDILEARNED</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="app-shell workspace font-sans">
      <header className="masthead gap-3">
        <Link className="wordmark" href="/" aria-label="Create your own map"><span>TDI</span>Learned</Link>
        <h1 className="hidden min-w-0 flex-1 truncate px-4 font-serif text-xl font-semibold sm:block">{currentTopic}</h1>
        <button className="nav-button" onClick={handleCopy}>
          {copied ? <Check size={18} /> : <Copy size={18} />}
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </header>
      <div className="map-layout">
        <section className="map-column" aria-label="Shared map"><KnowledgeCanvas /></section>
        {isDossierOpen && <DossierDrawer />}
      </div>
    </main>
  );
}
