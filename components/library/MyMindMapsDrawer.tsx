'use client';

import { useEffect, useState } from 'react';
import { ArrowRightIcon, ArrowUpRightIcon, TrashIcon } from '@phosphor-icons/react';
import { isCloudConfigured, supabase } from '@/lib/supabase/client';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { Modal } from '@/components/ui/Modal';

interface LibraryProps {
  isOpen: boolean;
  onClose: () => void;
  onBrowseTopics: () => void;
}

interface MapEntry {
  id: string;
  title: string;
  updated_at: string;
}

function recentMaps(): MapEntry[] {
  try {
    const sessions = JSON.parse(localStorage.getItem('tdilearned_topic_sessions') || '{}');
    return Object.keys(sessions)
      .filter(topic => sessions[topic]?.nodes?.length)
      .sort((a, b) => sessions[b].timestamp - sessions[a].timestamp)
      .map(title => ({ id: title, title, updated_at: new Date(sessions[title].timestamp).toLocaleDateString() }));
  } catch {
    return [];
  }
}

export function MyMindMapsDrawer({ isOpen, onClose, onBrowseTopics }: LibraryProps) {
  const [recent, setRecent] = useState<MapEntry[]>([]);
  const [cloud, setCloud] = useState<MapEntry[]>([]);
  const [showCloud, setShowCloud] = useState(false);
  const [status, setStatus] = useState('');
  const [confirmId, setConfirmId] = useState('');
  const load = useMindMapStore(s => s.loadMindMapById);
  const restore = useMindMapStore(s => s.restoreSessionFromURL);

  useEffect(() => {
    if (!isOpen) return;
    setRecent(recentMaps());
    if (!showCloud || !isCloudConfigured) return;
    let current = true;
    async function loadCloud() {
      setStatus('Loading maps…');
      const { data: { user } } = await supabase.auth.getUser();
      if (!current) return;
      if (!user) {
        setStatus('Sign in to see the maps saved to your account.');
        return;
      }
      const { data, error } = await supabase.from('mindmaps')
        .select('id, title, updated_at').eq('user_id', user.id)
        .order('updated_at', { ascending: false });
      if (!current) return;
      setCloud((data || []).map(map => ({ ...map, updated_at: new Date(map.updated_at).toLocaleDateString() })));
      setStatus(error ? 'Could not load your saved maps. Try again.' : '');
    }
    void loadCloud().catch(() => { if (current) setStatus('Cloud storage is unavailable. Try again.'); });
    return () => { current = false; };
  }, [isOpen, showCloud]);

  async function openMap(map: MapEntry) {
    if (showCloud) {
      if (await load(map.id)) onClose();
      else setStatus('Could not open this map. Try again.');
      return;
    }
    window.history.pushState({}, '', '/?topic=' + encodeURIComponent(map.title));
    if (restore()) onClose();
    else setStatus('This map is no longer available.');
  }

  async function removeMap(id: string) {
    setConfirmId('');
    const { error } = await supabase.from('mindmaps').delete().eq('id', id);
    if (error) setStatus('Could not delete this map. Try again.');
    else setCloud(previous => previous.filter(map => map.id !== id));
  }

  const maps = showCloud ? cloud : recent;

  return (
    <Modal open={isOpen} onClose={onClose} label="Your library" subtitle={isCloudConfigured ? undefined : 'Cloud sync is unavailable. Showing maps saved on this device.'} closeLabel="Close library">
      {isCloudConfigured && (
        <div className="flex gap-6 border-b border-neutral-200">
          {['On this device', 'In the cloud'].map((label, index) => (
            <button
              key={label}
              className="text-button aria-pressed:underline"
              aria-pressed={showCloud === !!index}
              onClick={() => { setStatus(''); setConfirmId(''); setShowCloud(!!index); }}
            >{label}</button>
          ))}
        </div>
      )}
      {status && <p role="status" className="py-5 text-sm text-neutral-600">{status}</p>}
      {!maps.length && !status ? (
        <div className="space-y-5 py-5">
          <p className="text-neutral-600">{showCloud ? 'You haven’t saved any maps to your account.' : 'Maps you open on this device will appear here.'}</p>
          <button className="primary-button" onClick={onBrowseTopics}>Browse topics <ArrowRightIcon size={18} /></button>
        </div>
      ) : (
        <div className="divide-y divide-neutral-200">
          {maps.map(map => (
            <div key={map.id} className="flex items-center gap-3">
              <button className="group flex min-w-0 flex-1 items-center gap-4 py-4 text-left" onClick={() => openMap(map)}>
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-lg font-semibold group-hover:underline [overflow-wrap:anywhere]">{map.title}</span>
                  <span className="text-sm text-neutral-600">{map.updated_at}</span>
                </span>
                {!showCloud && <ArrowUpRightIcon size={18} />}
              </button>
              {showCloud && (confirmId === map.id ? (
                <div className="flex gap-2">
                  <button className="text-button" onClick={() => setConfirmId('')}>Cancel</button>
                  <button className="text-button" onClick={() => removeMap(map.id)}>Delete</button>
                </div>
              ) : (
                <button className="icon-button" aria-label={'Delete ' + map.title} onClick={() => setConfirmId(map.id)}><TrashIcon size={18} /></button>
              ))}
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
