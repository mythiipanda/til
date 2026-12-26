'use client';

import { useState, useRef, useEffect } from 'react';
import { useMindMapStore } from '@/lib/store/useMindMapStore';
import { MarkdownContent } from '@/components/ui/MarkdownContent';
import { ThinkingReasoning } from '@/components/agent/ThinkingReasoning';
import { WebSearch } from '@/components/agent/WebSearch';
import { InlineCitations } from '@/components/agent/InlineCitations';
import { StreamingText } from '@/components/agent/StreamingText';
import {
  ArrowUpIcon, ArrowCounterClockwiseIcon as RotateCcw, CheckIcon as Check,
  CopyIcon as Copy, ChatCircleIcon, PushPinIcon as BookmarkPlus, LightbulbIcon,
  SpinnerGapIcon as Loader2, XIcon,
} from '@phosphor-icons/react';
import { ModelSelector } from '@/components/model/ModelSelector';
import { copyTextToClipboard } from '@/lib/utils/export';

const NOW = () => Date.now();

function elapsedSeconds(t0: number, t1: number): string {
  return `${Math.max(1, Math.round((t1 - t0) / 1000))}s`;
}

export function ChatComposer() {
  const [input, setInput] = useState('');
  const [isExpanded, setIsExpanded] = useState(true);
  const [showIdeas, setShowIdeas] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const [pinnedMsgIndices, setPinnedMsgIndices] = useState<number[]>([]);
  const [copiedMsgIdx, setCopiedMsgIdx] = useState<number | null>(null);

  const currentTopic = useMindMapStore(s => s.currentTopic);
  const chatMessages = useMindMapStore(s => s.chatMessages);
  const isChatStreaming = useMindMapStore(s => s.isChatStreaming);
  const sendChat = useMindMapStore(s => s.sendChat);
  const retryChat = useMindMapStore(s => s.retryChat);
  const pinChatToCanvas = useMindMapStore(s => s.pinChatToCanvas);
  const nodes = useMindMapStore(s => s.nodes);
  const hasModels = useMindMapStore(s => s.availableModels.some(m => m.is_available));
  const selectedNodeId = useMindMapStore(s => s.selectedNodeId);
  const activeDossier = useMindMapStore(s => s.activeDossier);

  const chatScrollContainerRef = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState(NOW);

  useEffect(() => {
    if (chatScrollContainerRef.current) {
      const el = chatScrollContainerRef.current;
      const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
      if (isNearBottom || isChatStreaming) {
        const prefersReduced = typeof window !== 'undefined'
          && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollTo({ top: el.scrollHeight, behavior: prefersReduced ? 'auto' : 'smooth' });
      }
    }
  }, [chatMessages, isChatStreaming]);

  // Tick once per second while streaming so "Thought for Ns" stays fresh.
  useEffect(() => {
    if (!isChatStreaming) return;
    const id = setInterval(() => setNow(NOW()), 1000);
    return () => clearInterval(id);
  }, [isChatStreaming]);

  if (!currentTopic) return null;

  const activeNode = nodes.find(n => n.id === selectedNodeId) ||
                     nodes.find(n => (n.data as { isRoot?: boolean })?.isRoot) ||
                     nodes[0];

  const rawLlmQuestions: string[] = [];
  const nodeQuestions = (activeNode?.data?.suggested_questions as string[]) || [];
  const dossierQuestions = activeDossier?.suggestedQuestions || [];

  [...nodeQuestions, ...dossierQuestions].forEach((q) => {
    if (q && typeof q === 'string' && !rawLlmQuestions.includes(q.trim())) {
      rawLlmQuestions.push(q.trim());
    }
  });

  const lastAssistantMsg = chatMessages.slice().reverse().find(m => m.role === 'assistant');
  if (lastAssistantMsg?.suggestedFollowUps && lastAssistantMsg.suggestedFollowUps.length > 0) {
    lastAssistantMsg.suggestedFollowUps.forEach((q) => {
      if (q && !rawLlmQuestions.includes(q.trim())) {
        rawLlmQuestions.unshift(q.trim());
      }
    });
  }

  const suggestedQuestions: Array<{ label: string; query: string }> = rawLlmQuestions.slice(0, 3).map((q) => ({
    label: q,
    query: q,
  }));

  if (suggestedQuestions.length === 0) {
    if (activeDossier?.rabbitHoles && activeDossier.rabbitHoles.length > 0) {
      activeDossier.rabbitHoles.slice(0, 3).forEach((rh) => {
        if (rh.teaser) {
          suggestedQuestions.push({ label: rh.teaser, query: `${rh.teaser} (Context: ${currentTopic})` });
        }
      });
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = input.trim();
    if (!q || isChatStreaming) return;
    setInput('');
    setIsExpanded(true);
    setShowIdeas(false);
    sendChat(q);
  };

  const handleSelectSuggestedQuestion = (query: string) => {
    if (isChatStreaming) return;
    setInput(query);
    setShowIdeas(false);
    inputRef.current?.focus();
  };

  const handlePin = (idx: number, question: string, answer: string, citations?: Array<{ title?: string; url: string }>) => {
    if (pinnedMsgIndices.includes(idx)) return;
    pinChatToCanvas(question, answer, citations);
    setPinnedMsgIndices(prev => [...prev, idx]);
  };

  const handleCopy = async (idx: number, text: string) => {
    if (await copyTextToClipboard(text)) {
      setCopiedMsgIdx(idx);
      setTimeout(() => setCopiedMsgIdx(null), 2000);
    }
  };

  return (
    <div className="relative shrink-0 border-t border-neutral-200 bg-white p-2 sm:p-3">
      {chatMessages.length > 0 && isExpanded && !showIdeas && (
        <section aria-label="Conversation" className="absolute inset-x-0 bottom-full z-10 flex max-h-[min(50dvh,460px)] flex-col overflow-hidden border-y border-neutral-200 bg-white">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-neutral-200 pl-4">
            <h2 className="truncate font-serif text-lg font-semibold">{currentTopic}</h2>
            <button onClick={() => setIsExpanded(false)} className="icon-button" aria-label="Collapse conversation">
              <XIcon size={18} />
            </button>
          </div>
          {/* Messages Scroll Area */}
          <div ref={chatScrollContainerRef} className="flex-1 overflow-y-auto px-4 py-4 space-y-5 custom-scrollbar select-text">
            {chatMessages.map((msg, idx) => {
              const prevUserMsg = idx > 0 && chatMessages[idx - 1]?.role === 'user' ? chatMessages[idx - 1].content : currentTopic;
              const isPinned = pinnedMsgIndices.includes(idx);
              const isCopied = copiedMsgIdx === idx;
              const isStreamingThis = isChatStreaming && idx === chatMessages.length - 1;
              const startedAt = msg.timestamp;

              return (
                <div key={idx} className="space-y-2.5">
                  {msg.role === 'user' ? (
                    <div className="flex gap-2.5">
                      <span className="font-sans text-xs font-bold text-neutral-600 shrink-0 pt-1 w-8">
                        You
                      </span>
                      <p className="font-serif font-semibold text-[15px] text-black leading-snug pt-0.5">
                        {msg.content}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-2.5">
                        <span className="font-sans text-xs font-bold text-neutral-600 shrink-0 pt-1 w-8">
                          Agent
                        </span>
                        <div className="space-y-2 flex-1 min-w-0">
                          {/* Live reasoning / verified trace */}
                          {((isStreamingThis && (msg.thoughts?.length ?? 0) > 0) || (msg.thoughts && msg.thoughts.length > 0)) && (
                            <ThinkingReasoning
                              lines={msg.thoughts || []}
                              active={isStreamingThis}
                              doneLabel={<span className="tabular-nums">Thought for {elapsedSeconds(startedAt, isStreamingThis ? now : msg.timestamp || startedAt)}</span>}
                            />
                          )}

                          {/* Web search sources */}
                          {msg.toolCalls && msg.toolCalls.length > 0 && (
                            <WebSearch
                              query={msg.toolCalls[0].query || prevUserMsg}
                              sources={msg.sources || []}
                              active={isStreamingThis}
                            />
                          )}

                          {/* Answer prose with direct interactive citations */}
                          {msg.content ? (
                            <div className="font-body text-sm text-neutral-900 leading-relaxed">
                              <StreamingText streaming={isStreamingThis}>
                                <MarkdownContent content={msg.content} sources={msg.sources} />
                              </StreamingText>
                            </div>
                          ) : isStreamingThis && (
                            <div className="flex items-center gap-2 font-sans text-xs text-neutral-600 py-1">
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-black" />
                              <span className="font-bold animate-pulse text-black">Thinking…</span>
                            </div>
                          )}

                          {/* Inline citations footer */}
                          {msg.sources && msg.sources.length > 0 && !isStreamingThis && (
                            <InlineCitations sources={msg.sources} />
                          )}

                          {/* Stream error + chat-only retry */}
                          {msg.streamError && !isStreamingThis && (
                            <div className="flex items-center gap-2 pt-1.5">
                              <span className="font-sans text-xs font-bold bg-black text-white px-2 py-1 leading-snug">
                                {msg.streamError}
                              </span>
                              <button
                                onClick={() => retryChat(prevUserMsg)}
                                className="inline-flex items-center gap-1 px-2 py-1 border border-black font-sans text-xs font-bold text-black hover:bg-black hover:text-white transition-colors"
                              >
                                <RotateCcw className="w-3 h-3" />
                                Retry
                              </button>
                            </div>
                          )}

                          {/* Message actions & Proof of model badge */}
                          {msg.content && !isStreamingThis && (
                            <div className="flex items-center justify-between pt-1 border-t border-neutral-100 mt-1.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleCopy(idx, msg.content)}
                                  className="p-1.5 text-neutral-600 hover:text-black hover:bg-neutral-100 transition-colors"
                                  title="Copy answer"
                                  aria-label={isCopied ? 'Answer copied' : 'Copy answer'}
                                >
                                  {isCopied ? (
                                    <Check key="copied" className="w-3.5 h-3.5 icon-swap-enter" />
                                  ) : (
                                    <Copy key="copy" className="w-3.5 h-3.5 icon-swap-enter" />
                                  )}
                                </button>
                                <button
                                  onClick={() => handlePin(idx, prevUserMsg, msg.content, msg.sources?.map(s => ({ title: s.title, url: s.url })))}
                                  disabled={isPinned}
                                  className={`p-1.5 transition-colors flex items-center gap-1 font-sans text-xs font-bold ${
                                    isPinned
                                      ? 'text-neutral-600 cursor-default'
                                      : 'text-neutral-600 hover:text-black hover:bg-neutral-100'
                                  }`}
                                  title="Pin this answer as a card on the mindmap canvas"
                                >
                                  {isPinned ? <Check key="pinned" className="w-3.5 h-3.5 icon-swap-enter" /> : <BookmarkPlus key="pin" className="w-3.5 h-3.5 icon-swap-enter" />}
                                  {isPinned ? <span>Pinned</span> : <span>Pin</span>}
                                </button>
                              </div>

                              {(msg.modelLabel || msg.model) && (
                                <div className="flex items-center gap-1.5 font-sans text-xs text-neutral-600 select-none pr-1">
                                  <span className="text-neutral-600">VIA</span>
                                  <span className="font-semibold text-neutral-600">{msg.modelLabel || msg.model}</span>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Follow-up chips */}
                          {msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && !isStreamingThis && (
                            <div className="pt-1.5 space-y-1.5">
                              <span className="font-sans text-xs tracking-widest text-neutral-600 font-bold">
                                RELATED QUESTIONS
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {msg.suggestedFollowUps.slice(0, 3).map((fu, fuIdx) => (
                                  <button
                                    key={fuIdx}
                                    onClick={() => handleSelectSuggestedQuestion(fu)}
                                    className="px-2.5 py-1.5 bg-white hover:bg-black hover:text-white text-black border-2 border-black font-body text-xs transition-colors duration-100 text-left"
                                  >
                                    {fu}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </section>
      )}

      {showIdeas && (
        <div className="absolute inset-x-0 bottom-full z-10 mx-auto max-h-[45dvh] max-w-3xl divide-y divide-neutral-200 overflow-auto border border-neutral-200 bg-white">
          {suggestedQuestions.map(q => (
            <button
              key={q.query}
              onClick={() => handleSelectSuggestedQuestion(q.query)}
              className="block min-h-11 w-full px-4 py-3 text-left text-sm hover:bg-neutral-100"
            >
              {q.label}
            </button>
          ))}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            setShowIdeas(false);
            setIsExpanded(false);
          }
        }}
        className="mx-auto flex max-w-3xl items-center gap-1 bg-neutral-100 p-1.5 focus-within:outline focus-within:outline-2"
      >
        {!!chatMessages.length && !isExpanded && (
          <button type="button" className="icon-button" onClick={() => { setShowIdeas(false); setIsExpanded(true); }} aria-label="Show conversation">
            <ChatCircleIcon size={20} />
          </button>
        )}
        {!!suggestedQuestions.length && (
          <button
            type="button"
            className="icon-button"
            onClick={() => setShowIdeas(!showIdeas)}
            aria-expanded={showIdeas}
            aria-label="Suggested questions"
            title="Suggested questions"
          >
            <LightbulbIcon size={20} />
          </button>
        )}
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={event => setInput(event.target.value)}
          onFocus={() => setShowIdeas(false)}
          placeholder="Ask a follow-up"
          maxLength={2000}
          aria-label="Ask a follow-up question"
          className="min-w-0 flex-1 bg-transparent px-2 py-2 text-base outline-none placeholder:text-neutral-600"
        />
        {hasModels && <div className="mr-2 hidden max-w-[30%] lg:block"><ModelSelector /></div>}
        <button
          type="submit"
          disabled={!input.trim() || isChatStreaming}
          className="primary-button !px-3"
          aria-label="Ask"
        >
          {isChatStreaming ? <Loader2 className="size-5 animate-spin" /> : <ArrowUpIcon size={20} />}
        </button>
      </form>
    </div>
  );
}
