'use client';

import { useState } from 'react';
import { ArrowUpRightIcon, CopyIcon, FileTextIcon, ImageIcon, ShareFatIcon } from '@phosphor-icons/react';
import { Modal } from '@/components/ui/Modal';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { isCloudConfigured } from '@/lib/supabase/client';
import { copyTextToClipboard, exportDossierMarkdown, mapExportFilename, slugifyTopic } from '@/lib/utils/export';
import { trackLaunchEvent } from '@/lib/metrics/launch-events';

function download(href: string, filename: string) {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  link.click();
}

export function ShareModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const nodes = useMindMapStore(s => s.nodes);
  const currentTopic = useMindMapStore(s => s.currentTopic);
  const activeDossier = useMindMapStore(s => s.activeDossier);
  const generateShareLink = useMindMapStore(s => s.generateShareLink);
  const [url, setUrl] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [status, setStatus] = useState('');

  const title = String(nodes[0]?.data.title || currentTopic || 'Mind map');

  async function publish() {
    if (!isCloudConfigured || publishing) return;
    setPublishing(true);
    setStatus('');
    try {
      const link = await generateShareLink();
      if (!link) throw new Error();
      setUrl(link);
    } catch {
      setStatus('Could not publish this map. Try again or download a copy.');
    } finally {
      setPublishing(false);
    }
  }

  function exportMarkdown() {
    const notes = nodes.map(({ type, data }) => {
      if (type !== 'note') return ['### ' + data.title, data.summary, data.wow_fact].filter(Boolean).join('\n\n');
      const citations = data.citations as Array<{ title?: string; url: string }> | undefined;
      return ['### ' + data.question, data.answer, ...(citations || []).map(c => '- ' + (c.title || c.url) + ' ' + c.url)].join('\n\n');
    });
    const text = [activeDossier ? exportDossierMarkdown(activeDossier) : '# ' + title, '## Map', ...notes].join('\n\n');
    const href = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }));
    download(href, (slugifyTopic(title) || 'mindmap') + '-notes.md');
    URL.revokeObjectURL(href);
  }

  async function exportPng() {
    const canvas = document.querySelector<HTMLElement>('.react-flow');
    if (!canvas?.clientWidth) {
      setStatus('Close the reader to make the canvas visible, then try again.');
      return;
    }
    setExporting(true);
    setStatus('');
    try {
      const { toPng } = await import('html-to-image');
      const png = await toPng(canvas, {
        backgroundColor: '#fff',
        pixelRatio: 2,
        filter: element => !element.classList?.contains('react-flow__minimap'),
      });
      download(png, mapExportFilename(title));
    } catch {
      setStatus('Could not render the map. Try again or download the Markdown file.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <Modal open={isOpen} onClose={onClose} label="Share and export mind map" title="Share and export" subtitle={title} closeLabel="Close share dialog">
      <div className="space-y-5 pt-2">
        <div className="space-y-3 text-sm">
          {isCloudConfigured ? (
            <>
              <p>Anyone with the public link can view this map and its notes.</p>
              {url ? (
                <>
                  <div className="flex gap-2">
                    <input type="url" aria-label="Public link" className="min-w-0 flex-1 bg-neutral-100 p-2 text-base" readOnly value={url} onFocus={event => event.target.select()} />
                    <button className="primary-button" onClick={async () => {
                      if (await copyTextToClipboard(url)) {
                        setStatus('Link copied');
                        trackLaunchEvent('share_copy', { topic: currentTopic });
                      } else setStatus('Select the link to copy it manually.');
                    }}><CopyIcon size={17} /> Copy</button>
                  </div>
                  <div className="flex flex-wrap gap-x-4">
                    {typeof navigator.share === 'function' && (
                      <button className="text-button" onClick={() => navigator.share({ title, url }).catch(() => {})}><ShareFatIcon size={17} /> Share</button>
                    )}
                    <a className="text-button" href={'https://twitter.com/intent/tweet?url=' + encodeURIComponent(url)} target="_blank" rel="noopener noreferrer">Post on X <ArrowUpRightIcon /></a>
                    <a className="text-button" href={'https://www.reddit.com/submit?url=' + encodeURIComponent(url) + '&title=' + encodeURIComponent(title)} target="_blank" rel="noopener noreferrer">Reddit <ArrowUpRightIcon /></a>
                  </div>
                </>
              ) : (
                <button className="primary-button" disabled={publishing} onClick={publish}>{publishing ? 'Publishing…' : 'Create public link'}</button>
              )}
            </>
          ) : (
            <p className="text-neutral-600">Public links are unavailable on this installation. You can still download your map.</p>
          )}
        </div>
        <div className="flex flex-col items-start border-t border-neutral-200 pt-3">
          <button className="text-button" onClick={exportMarkdown}><FileTextIcon size={19} /> Download Markdown</button>
          <button className="text-button" disabled={exporting} onClick={exportPng}><ImageIcon size={19} /> {exporting ? 'Rendering…' : 'Download canvas as PNG'}</button>
        </div>
        {status && <p role="status" className="text-sm">{status}</p>}
      </div>
    </Modal>
  );
}
