import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api } from '@/lib/api';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { ResearchForm } from './LandingState';

const initialState = useMindMapStore.getInitialState();
const hub = { id: '126ad4d2', topic: 'Fermi paradox', category: 'Science', summary: '' };

afterEach(() => {
  useMindMapStore.setState(initialState, true);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.history.replaceState({}, '', '/');
  localStorage.clear();
});

function Search({ onOpen }: { onOpen: (topic: string, category?: string, id?: string) => void }) {
  const [query, setQuery] = useState('');
  const error = useMindMapStore(s => s.researchError);
  return (
    <>
      <ResearchForm query={query} onChange={setQuery} onOpen={onOpen} />
      {error && <p role="alert">{error}</p>}
    </>
  );
}

describe('Discovery', () => {
  it('rejects whitespace and opens an exact catalog match without starting live research', () => {
    useMindMapStore.setState({ precomputedHubs: [hub] });
    const open = vi.fn();
    render(<Search onOpen={open} />);
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: '  ' } });
    expect(screen.getByRole('button', { name: 'Research' })).toBeDisabled();
    fireEvent.change(input, { target: { value: '  FERMI PARADOX  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open map' }));
    expect(open).toHaveBeenCalledExactlyOnceWith('FERMI PARADOX', 'Science', hub.id);
  });

  it('keeps the query editable after a service failure and retries the revised query', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(api, 'precomputedList').mockRejectedValue(new Error('Offline'));
    render(<Search onOpen={topic => initialState.startResearch(topic)} />);
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: hub.topic } });
    fireEvent.submit(screen.getByRole('search'));
    expect(await screen.findByRole('alert')).toHaveTextContent('unavailable');
    expect(input).toHaveValue(hub.topic);
    expect(useMindMapStore.getState().isDossierOpen).toBe(false);
    fireEvent.change(input, { target: { value: 'The Great Emu War' } });
    fireEvent.submit(screen.getByRole('search'));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(new URL(fetch.mock.calls[1][0]).searchParams.get('topic')).toBe('The Great Emu War');
    await waitFor(() => expect(useMindMapStore.getState().isResearching).toBe(false));
  });

  it('retains the story and citations when a saved map is reopened on mobile', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width') }));
    const dossier = { nodeId: 'root', abstract: 'Full story', sources: [{ url: 'https://example.org' }] };
    vi.spyOn(api, 'precomputedHub').mockResolvedValue(Response.json({
      ...hub,
      root: { id: 'root', title: hub.topic },
      children: [],
      dossier,
    }));
    const fetchStory = vi.spyOn(api, 'dossier').mockResolvedValue(new Response(null, { status: 404 }));
    await initialState.loadPrecomputedHub(hub.id);
    useMindMapStore.setState(initialState, true);
    expect(initialState.restoreSessionFromURL()).toBe(true);
    await initialState.openDossier('root');
    expect(useMindMapStore.getState().activeDossier).toEqual(dossier);
    expect(fetchStory).not.toHaveBeenCalled();
  });

  it('keeps an open map when the next map cannot be loaded', async () => {
    const nodes = [{ id: 'current', position: { x: 0, y: 0 }, data: { title: 'Ship of Theseus' } }];
    useMindMapStore.setState({ nodes, currentTopic: 'Ship of Theseus' });
    vi.spyOn(api, 'precomputedHub').mockResolvedValue(new Response(null, { status: 404 }));
    await initialState.loadPrecomputedHub(hub.id);
    expect(useMindMapStore.getState()).toMatchObject({
      nodes,
      isLoadingHub: false,
      currentTopic: 'Ship of Theseus',
      researchError: expect.stringContaining('could not be opened'),
    });
  });

  it('uses an available model when the server default is absent', async () => {
    const model = { id: 'other:available-model', is_available: true };
    vi.spyOn(api, 'modelsCatalog').mockResolvedValue(Response.json({
      default_model: 'unlisted',
      models: [{ id: 'unavailable', is_available: false }, model],
    }));
    await initialState.fetchAvailableModels();
    expect(useMindMapStore.getState().selectedModelId).toBe(model.id);
  });
});
