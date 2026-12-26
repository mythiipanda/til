'use client';

import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { BookmarksIcon, CloudArrowUpIcon, SignOutIcon, UserCircleIcon } from '@phosphor-icons/react';
import { isCloudConfigured, supabase } from '@/lib/supabase/client';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { Modal } from '@/components/ui/Modal';
import { AuthModal } from './AuthModal';

export function UserMenu({ onOpenLibrary }: { onOpenLibrary: () => void }) {
  const [user, setUser] = useState<User | null>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const save = useMindMapStore(s => s.saveMindMap);
  const canSave = useMindMapStore(s => s.nodes.length > 0 && !!s.currentTopic);

  useEffect(() => {
    if (!isCloudConfigured) return;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user || null);
      if (session?.user) setOpen(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!isCloudConfigured) return null;

  if (!user) return (
    <>
      <button className="primary-button" onClick={() => setOpen(true)}>Sign in</button>
      <AuthModal isOpen={open} onClose={() => setOpen(false)} />
    </>
  );

  return (
    <>
      <button className="nav-button" onClick={() => { setStatus(''); setOpen(true); }}>
        <UserCircleIcon size={22} /> Account
      </button>
      <Modal open={open} onClose={() => setOpen(false)} label="Account" subtitle={user.email} maxWidth="max-w-sm">
        <div className="flex flex-col items-start gap-1">
          <button onClick={() => { setOpen(false); onOpenLibrary(); }} className="text-button">
            <BookmarksIcon size={18} /> Library
          </button>
          {canSave && (
            <button
              disabled={status === 'Saving…'}
              onClick={async () => {
                setStatus('Saving…');
                const result = await save();
                setStatus(result.error ? 'Save failed. Try again.' : 'Saved');
              }}
              className="text-button"
            >
              <CloudArrowUpIcon size={18} /> Save to cloud
            </button>
          )}
          {status && <p role="status" className="text-sm">{status}</p>}
          <button className="text-button" onClick={async () => { await supabase.auth.signOut(); setOpen(false); }}>
            <SignOutIcon size={18} /> Sign out
          </button>
        </div>
      </Modal>
    </>
  );
}
