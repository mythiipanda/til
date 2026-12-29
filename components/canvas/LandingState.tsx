'use client';

import Image from 'next/image';
import { ArrowRightIcon, ArrowUpRightIcon, CaretDownIcon, MagnifyingGlassIcon, ShuffleIcon, SpinnerGapIcon } from '@phosphor-icons/react';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { CATEGORIES } from '@/types';
import { ModelSelector } from '@/components/model/ModelSelector';

const plates = [
  { topic: 'Fermi paradox', category: 'Science', image: 'telescope.png' },
  { topic: 'The Great Emu War', category: 'History', image: 'emu.png' },
  { topic: 'Ship of Theseus', category: 'Philosophy', image: 'trireme.png' },
  { topic: 'Gutenberg printing press', label: 'Gutenberg’s press', category: 'Technology', image: 'press.jpg' },
];

interface SearchProps {
  query: string;
  onChange: (query: string) => void;
  onOpen: (topic: string, category?: string, id?: string) => void;
}

export function ResearchForm({ query, onChange, onOpen }: SearchProps) {
  const hubs = useMindMapStore(s => s.precomputedHubs);
  const loading = useMindMapStore(s => s.isLoadingHub);
  const hasModels = useMindMapStore(s => s.availableModels.some(m => m.is_available));
  const match = hubs.find(h => h.topic.toLowerCase() === query.trim().toLowerCase());

  return (
    <form
      role="search"
      className="research-form"
      onSubmit={event => {
        event.preventDefault();
        if (query.trim() && !loading) onOpen(query.trim(), match?.category, match?.id);
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <MagnifyingGlassIcon size={22} className="shrink-0 text-neutral-600" />
        <input
          id="topic-query"
          type="search"
          data-initial-focus
          aria-label="Research a topic"
          placeholder="Enter a topic or question"
          autoComplete="off"
          maxLength={300}
          value={query}
          onChange={event => onChange(event.target.value)}
          className="w-full min-w-0 bg-transparent py-3 text-base outline-none placeholder:text-neutral-500 sm:text-lg"
        />
      </div>
      {hasModels && <div className="hidden max-w-[28%] md:block"><ModelSelector /></div>}
      <button
        disabled={!query.trim() || loading}
        className="primary-button"
        type="submit"
        aria-label={match ? 'Open map' : 'Research'}
      >
        <span className="hidden sm:inline">{match ? 'Open map' : 'Research'}</span>
        {loading ? <SpinnerGapIcon size={20} className="animate-spin" /> : <ArrowRightIcon size={20} />}
      </button>
    </form>
  );
}

interface LandingStateProps extends SearchProps {
  onBrowse: (category?: string) => void;
  onSurprise: () => void;
}

export default function LandingState({ onBrowse, onSurprise, ...search }: LandingStateProps) {
  const error = useMindMapStore(s => s.researchError);
  const loading = useMindMapStore(s => s.isLoadingHub);
  const retryCatalog = useMindMapStore(s => s.fetchPrecomputedHubs);
  const catalogUnavailable = useMindMapStore(s => s.catalogUnavailable);

  return (
    <section className="discovery">
      <div className="inquiry">
        <h1>What are you <em>curious about?</em></h1>
        <p className="description">Explore a topic in an interactive mind map with stories and sources.</p>
        <ResearchForm {...search} />
        {error && (
          <div role="alert" className="mt-4 text-sm text-neutral-700">
            {error}{' '}
            {catalogUnavailable && <button type="button" className="underline underline-offset-4" onClick={retryCatalog}>Reconnect to topics</button>}
          </div>
        )}
      </div>

      <section aria-label="Explore topics" className="reading-list">
        <div className="flex items-center justify-between gap-4 border-b border-neutral-300">
          <div className="flex items-center gap-6">
            <h2 className="font-serif text-[22px] font-semibold tracking-tight">
              <span className="hidden lg:inline">Featured topics</span>
              <button
                className="flex min-h-11 items-center gap-1.5 lg:hidden"
                onClick={() => onBrowse()}
                aria-label="Featured topics, browse all categories"
              >
                Featured topics <CaretDownIcon size={17} />
              </button>
            </h2>
            <div className="hidden items-center gap-5 lg:flex">
              {CATEGORIES.slice(0, 5).map(category => (
                <button key={category} onClick={() => onBrowse(category)} className="text-button">
                  {category}
                </button>
              ))}
              <button onClick={() => onBrowse()} className="text-button">All categories <CaretDownIcon size={15} /></button>
            </div>
          </div>
          <button className="text-button" onClick={onSurprise} disabled={loading}>
            <ShuffleIcon size={18} /> Surprise me
          </button>
        </div>

        <div className="plates">
          {plates.map(plate => (
            <button
              key={plate.topic}
              type="button"
              className="plate group"
              onClick={() => search.onOpen(plate.topic, plate.category)}
              disabled={loading}
            >
              <span className="plate-picture">
                <Image
                  src={'/plates/' + plate.image}
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 640px) 140px, 245px"
                  className="object-contain mix-blend-multiply"
                />
              </span>
              <span className="flex w-full flex-1 items-start justify-between gap-2">
                <span className="plate-title">{plate.label || plate.topic}</span>
                <ArrowUpRightIcon className="mt-1 shrink-0" size={19} />
              </span>
              <span className="mt-1.5 text-sm text-neutral-600">{plate.category}</span>
            </button>
          ))}
        </div>
      </section>
    </section>
  );
}
