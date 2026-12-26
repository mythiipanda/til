'use client';

import { memo, useState } from 'react';
import { Handle, Position } from '@xyflow/react';
import { ArrowUpRightIcon, PlusIcon } from '@phosphor-icons/react';
import { useMindMapStore } from '@/lib/store/useMindMapStore';

interface ResearchNodeData extends Record<string, unknown> {
  title: string;
  summary: string;
  imageUrl?: string | null;
  category?: string | null;
  wow_fact?: string | null;
  isRoot?: boolean;
  stacked?: boolean;
}

function ResearchNodeComponent({ id, data }: { id: string; data: ResearchNodeData }) {
  const startResearch = useMindMapStore(s => s.startResearch);
  const openDossier = useMindMapStore(s => s.openDossier);
  const isSelected = useMindMapStore(s => s.selectedNodeId === id);
  const [imageFailed, setImageFailed] = useState(false);
  const title = data.title.replaceAll('*', '');
  const summary = data.summary?.replaceAll('*', '');
  return (
    <article className="map-node group cursor-pointer" data-selected={isSelected} data-root={!!data.isRoot}>
      <Handle type="target" position={Position.Left} className="!opacity-0" />
      <div className="flex items-center justify-between gap-2 text-sm text-neutral-600">
        <span className="truncate">{data.category || 'Topic'}</span>
        {data.isRoot && <span className="shrink-0 font-medium text-neutral-800">Starting point</span>}
      </div>
      <div className="mt-2 flex items-start justify-between gap-4">
        <h2 className="node-heading" title={title}>{title}</h2>
        {!imageFailed && data.imageUrl && (
          <img
            src={data.imageUrl}
            alt=""
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="hidden size-[72px] shrink-0 object-cover grayscale transition-[filter] group-hover:grayscale-0 image-outline md:block"
          />
        )}
      </div>
      {data.isRoot && summary && <p className="mt-3 hidden font-body leading-relaxed text-neutral-700 md:line-clamp-3">{summary}</p>}
      <div className="mt-auto flex items-end justify-between gap-4 pt-2">
        <button
          className="text-button nodrag nopan"
          onClick={() => openDossier(id)}
          aria-label={'Read story about ' + title}
        >
          Read story <ArrowUpRightIcon size={16} />
        </button>
        {!data.isRoot && (
          <button
            className="text-button nodrag nopan"
            onClick={() => startResearch(data.title, data.category || undefined, id, data.summary, data.wow_fact || data.title)}
            aria-label={'Expand ' + title}
          >
            <PlusIcon size={16} /> Expand
          </button>
        )}
      </div>
      <Handle type="source" position={data.stacked ? Position.Bottom : Position.Right} className="!opacity-0" />
    </article>
  );
}

export default memo(ResearchNodeComponent);
