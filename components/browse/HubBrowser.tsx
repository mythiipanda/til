'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRightIcon, MagnifyingGlassIcon } from '@phosphor-icons/react';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { CATEGORIES } from '@/types';
import { FALLBACK_HUB_TOPICS } from '@/lib/data/fallback-hubs';
import { api } from '@/lib/api';
import { Modal } from '@/components/ui/Modal';

interface HubBrowserProps {
  initialCategory?: string;
  onClose: () => void;
  onOpen: (topic: string, category?: string, id?: string) => void;
}

interface Topic {
  id?: string;
  topic: string;
  category: string;
  summary?: string;
}

const pageSize = 40;

export function HubBrowser({ initialCategory, onClose, onOpen }: HubBrowserProps) {
  const hubs = useMindMapStore(s => s.precomputedHubs);
  const retryCatalog = useMindMapStore(s => s.fetchPrecomputedHubs);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory || '');
  const [visibleCount, setVisibleCount] = useState(pageSize);
  const [catalog, setCatalog] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    api.catalog(2000).then(async res => {
      if (!res.ok) return;
      const { topics } = await res.json();
      if (mounted && Array.isArray(topics)) {
        setCatalog(topics.map(t => ({
          id: t.precomputed ? t.id : undefined,
          topic: t.title || t.topic,
          category: t.category || 'General',
          summary: t.summary,
        })).filter(t => t.topic));
      }
    }).catch(() => {
      // Keep the existing topic suggestions visible if the service is offline.
    }).finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [attempt]);

  const items = useMemo(() => {
    const topics = new Map<string, Topic>();
    for (const entry of [...hubs, ...catalog, ...FALLBACK_HUB_TOPICS]) {
      const key = entry.topic.trim().toLowerCase();
      if (!topics.has(key)) topics.set(key, entry);
    }
    return Array.from(topics.values());
  }, [hubs, catalog]);

  const term = query.trim().toLowerCase();
  const filtered = items.filter(item =>
    (!category || item.category.toLowerCase() === category.toLowerCase()) &&
    (item.topic.toLowerCase().includes(term) || item.summary?.toLowerCase().includes(term))
  );

  return (
    <Modal open onClose={onClose} label="Topics browser" title="Browse topics" maxWidth="max-w-2xl" closeLabel="Close catalog">
      <div className="flex flex-wrap gap-2 pb-3">
        <label className="flex min-h-11 min-w-36 flex-1 items-center gap-2 bg-neutral-100 px-3 focus-within:outline">
          <MagnifyingGlassIcon size={20} />
          <input
            type="search"
            value={query}
            onChange={e => { setQuery(e.target.value); setVisibleCount(pageSize); }}
            placeholder="Filter topics"
            aria-label="Filter topics"
            className="w-full min-w-0 bg-transparent text-base outline-none"
          />
        </label>
        <select
          aria-label="Category"
          value={category}
          onChange={e => { setCategory(e.target.value); setVisibleCount(pageSize); }}
          className="min-h-11 max-w-full bg-neutral-100 px-2 text-base"
        >
          <option value="">All categories</option>
          {CATEGORIES.map(cat => <option key={cat}>{cat}</option>)}
        </select>
      </div>

      {!loading && !catalog.length && !hubs.length && (
        <p role="status" className="mb-3 text-sm text-neutral-600">
          The catalog is unavailable. Showing suggested topics.{' '}
          <button className="underline" onClick={() => { retryCatalog(); setAttempt(a => a + 1); }}>Retry</button>
        </p>
      )}

      <div key={term + category} className="max-h-[54dvh] divide-y divide-neutral-200 overflow-y-auto overscroll-contain border-t border-neutral-200 px-1 pb-1">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-neutral-600" role="status">
            {loading ? 'Loading topics…' : (
              <>
                <p>No matching topics.</p>
                <button className="text-button" onClick={() => { setCategory(''); setQuery(''); }}>Clear filters</button>
                {(term || category) && <button className="text-button ml-4" onClick={() => onOpen(query.trim() || category, category)}>Research this topic</button>}
              </>
            )}
          </div>
        ) : filtered.slice(0, visibleCount).map(item => (
          <button
            key={item.topic}
            onClick={() => onOpen(item.topic, item.category, item.id)}
            className="group flex w-full items-center justify-between gap-4 py-4 text-left focus-visible:outline-offset-[-2px]"
          >
            <span className="min-w-0">
              <span className="block font-serif text-xl font-semibold leading-snug group-hover:underline [overflow-wrap:anywhere]">
                {item.topic.replaceAll('*', '')}
              </span>
              <span className="mt-1 block text-sm text-neutral-600">
                {item.category} · {item.id ? 'Open map' : 'Research topic'}
              </span>
            </span>
            <ArrowUpRightIcon size={18} className="shrink-0" />
          </button>
        ))}
        {filtered.length > visibleCount && (
          <button onClick={() => setVisibleCount(c => c + pageSize)} className="text-button w-full">Show more topics</button>
        )}
      </div>
    </Modal>
  );
}
