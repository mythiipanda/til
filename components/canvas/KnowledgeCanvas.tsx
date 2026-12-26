'use client';

import { useCallback, useEffect, useRef } from 'react';
import { ReactFlow, ReactFlowProvider, Background, BackgroundVariant, MiniMap, useReactFlow } from '@xyflow/react';
import { fitDefaultLayout } from '@/lib/utils/map-layout';
import { CrosshairIcon, FrameCornersIcon, MinusIcon, PlusIcon, ShuffleIcon, SpinnerGapIcon } from '@phosphor-icons/react';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import ResearchNode from './ResearchNode';
import PinnedNoteNode from './PinnedNoteNode';

const nodeTypes = { research: ResearchNode, note: PinnedNoteNode };
const fitOptions = { padding: 0.09, maxZoom: 1.1 };

export function KnowledgeCanvas() {
  return (
    <ReactFlowProvider>
      <CanvasInner />
    </ReactFlowProvider>
  );
}

function CanvasInner() {
  const nodes = useMindMapStore(s => s.nodes);
  const edges = useMindMapStore(s => s.edges);
  const onNodesChange = useMindMapStore(s => s.onNodesChange);
  const onEdgesChange = useMindMapStore(s => s.onEdgesChange);
  const currentTopic = useMindMapStore(s => s.currentTopic);
  const openDossier = useMindMapStore(s => s.openDossier);
  const isResearching = useMindMapStore(s => s.isResearching);
  const hubs = useMindMapStore(s => s.precomputedHubs);
  const loadHub = useMindMapStore(s => s.loadPrecomputedHub);
  const flush = useMindMapStore(s => s.flushCanvasAutosave);
  const { fitView, zoomIn, zoomOut } = useReactFlow();
  const shell = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const fit = useCallback(() => {
    if (!isDragging.current) void fitView(fitOptions);
  }, [fitView]);

  useEffect(() => {
    if (!shell.current || !nodes.length) return;
    const breakpoint = window.matchMedia('(max-width: 767px)');
    function setLayout() {
      const current = useMindMapStore.getState().nodes;
      const next = fitDefaultLayout(current, breakpoint.matches);
      if (current !== next) useMindMapStore.setState({ nodes: next });
    }
    setLayout();
    breakpoint.addEventListener('change', setLayout);
    const observer = new ResizeObserver(fit);
    observer.observe(shell.current);
    return () => {
      breakpoint.removeEventListener('change', setLayout);
      observer.disconnect();
    };
  }, [fit, nodes.length, nodes[0]?.id]);

  useEffect(() => {
    function onVisibilityChange() { if (document.visibilityState === 'hidden') flush(); }
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', flush);
    };
  }, [flush]);

  if (!nodes.length) return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center" role="status">
      <SpinnerGapIcon size={24} className="animate-spin" />
      <p className="font-serif text-2xl [overflow-wrap:anywhere]">{isResearching ? 'Researching ' + currentTopic : 'Opening map…'}</p>
    </div>
  );

  const root = nodes[0];

  return (
    <div ref={shell} className="map-surface">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={(event, node) => {
          if (node.type === 'research' && !(event.target as HTMLElement).closest('button')) void openDossier(node.id);
        }}
        onNodeDragStart={() => { isDragging.current = true; }}
        onNodeDragStop={() => { isDragging.current = false; flush(); }}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={fitOptions}
        proOptions={{ hideAttribution: true }}
        minZoom={0.16}
        maxZoom={2.5}
        defaultEdgeOptions={{ type: 'smoothstep' }}
        nodesConnectable={false}
        deleteKeyCode={null}
      >
        <Background variant={BackgroundVariant.Dots} size={1.3} gap={22} color="#cecece" />
        {nodes.length > 4 && (
          <MiniMap className="hidden lg:block" pannable zoomable ariaLabel="Map overview"
            maskColor="rgba(255,255,255,0.8)" nodeColor={node => node.selected || node.id === root.id ? '#181818' : '#aaa'}
          />
        )}
      </ReactFlow>
      <div className="canvas-tools" role="group" aria-label="Map controls">
        <button className="icon-button" onClick={() => zoomOut()} title="Zoom out" aria-label="Zoom out"><MinusIcon size={18} /></button>
        <button className="icon-button" onClick={() => zoomIn()} title="Zoom in" aria-label="Zoom in"><PlusIcon size={18} /></button>
        <button className="icon-button" onClick={fit} title="Fit map" aria-label="Fit map"><FrameCornersIcon size={19} /></button>
        <button className="icon-button" onClick={() => fitView({ nodes: [root], maxZoom: 1 })} title="Center on the first topic" aria-label="Center origin"><CrosshairIcon size={19} /></button>
        {hubs.length > 0 && (
          <button
            className="icon-button hidden md:inline-flex"
            onClick={() => loadHub(hubs[Math.floor(Math.random() * hubs.length)].id)}
            title="Surprise me"
            aria-label="Surprise me"
          ><ShuffleIcon size={19} /></button>
        )}
      </div>
    </div>
  );
}
