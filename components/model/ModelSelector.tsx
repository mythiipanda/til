'use client';

import { CaretDownIcon } from '@phosphor-icons/react';
import { useMindMapStore } from '@/lib/store/useMindMapStore';

export function ModelSelector() {
  const selected = useMindMapStore(s => s.selectedModelId);
  const models = useMindMapStore(s => s.availableModels);
  const setModel = useMindMapStore(s => s.setSelectedModelId);
  const refresh = useMindMapStore(s => s.fetchAvailableModels);
  const active = models.find(m => m.id === selected && m.is_available);

  if (!models.some(m => m.is_available)) {
    return (
      <button type="button" className="text-button" onClick={refresh} title="Check for research models">
        Live research unavailable <span className="underline">Retry</span>
      </button>
    );
  }

  return (
    <label className="relative flex min-h-11 min-w-0 items-center gap-1 font-sans text-sm text-neutral-700 hover:text-black focus-within:outline focus-within:outline-2">
      <span className="truncate">{active?.name || 'Choose a model'}</span>
      <CaretDownIcon size={14} className="shrink-0" />
      <select
        value={active?.id || ''}
        onChange={e => setModel(e.target.value)}
        className="absolute inset-0 w-full cursor-pointer text-base opacity-0"
        aria-label="Research model"
      >
        {!active && <option disabled value="">Choose a model</option>}
        {Array.from(new Set(models.map(m => m.provider_label))).map(provider => (
          <optgroup key={provider} label={provider}>
            {models.filter(m => m.provider_label === provider).map(model => (
              <option key={model.id} value={model.id} disabled={!model.is_available}>
                {model.name}{model.is_available ? '' : ' (unavailable)'}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}
