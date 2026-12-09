import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import { manualLocation } from '../lib/decision';
import { Field, fieldAttributes } from './ui';

import type { Location } from '../lib/data';
import type { KeyboardEvent } from 'react';

type Props = {
  id: string;
  locations: readonly Location[];
  value: string;
  error?: string;
  onChange: (id: string) => void;
};

const manualOption: Location = { id: manualLocation, name: 'Masukkan lokasi lain', province: '' };
const emptyMessage = 'Kota atau kabupaten tidak ditemukan.';

function searchText(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

export function LocationField({ id, locations, value, error, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const [popup, setPopup] = useState<{ query?: string; activeIndex?: number }>();
  const open = popup !== undefined;
  const listId = `${id}-options`;
  const selectedIndex =
    value === manualLocation ? locations.length : locations.findIndex((city) => city.id === value);
  const selected = selectedIndex < 0 ? undefined : (locations[selectedIndex] ?? manualOption);
  const searchIndex = useMemo(
    () => locations.map((city) => ({ city, text: searchText(`${city.name} ${city.province}`) })),
    [locations]
  );
  const query = searchText(popup?.query ?? '');
  const matches = useMemo(() => {
    if (!query) return locations;
    const terms = query.split(' ');
    return searchIndex
      .filter(({ text }) => terms.every((term) => text.includes(term)))
      .map(({ city }) => city);
  }, [locations, query, searchIndex]);
  const activeIndex = popup?.activeIndex ?? (query && matches.length ? 0 : undefined);
  const activeId = activeIndex === undefined ? undefined : `${listId}-${activeIndex}`;

  useLayoutEffect(() => {
    if (!open || !input.current || !menu.current) return;
    const { top, bottom } = input.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - bottom;
    menu.current.toggleAttribute(
      'data-above',
      spaceBelow < menu.current.offsetHeight + 6 && top > spaceBelow
    );
  }, [open, matches.length]);

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  function select(option: Location) {
    if (option.id !== value) onChange(option.id);
    setPopup(undefined);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const down = event.key === 'ArrowDown';
      const lastIndex = matches.length;
      const index = activeIndex ?? (down ? -1 : lastIndex + 1);
      setPopup({
        ...popup,
        activeIndex: Math.max(0, Math.min(lastIndex, index + (down ? 1 : -1))),
      });
    } else if (popup && event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex !== undefined) select(matches[activeIndex] ?? manualOption);
    } else if (popup && event.key === 'Escape') {
      event.preventDefault();
      setPopup(undefined);
    }
  }

  function renderOption(option: Location, index: number) {
    const isSelected = option.id === value;
    return (
      <div
        key={option.id}
        id={`${listId}-${index}`}
        role="option"
        aria-selected={isSelected}
        data-active={activeIndex === index || undefined}
        className="flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3 py-2 text-base leading-snug hover:bg-subtle data-active:bg-mint sm:text-sm"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => select(option)}
      >
        <span className="min-w-0 font-semibold wrap-anywhere">
          {option.name}
          {option.province && (
            <span className="block text-xs font-medium text-muted">{option.province}</span>
          )}
        </span>
        {isSelected && <Check className="size-4 shrink-0 text-good" aria-hidden="true" />}
      </div>
    );
  }

  return (
    <Field id={id} label="Kota / kabupaten" error={error}>
      <div className="relative">
        <div className="relative">
          <Search className="input-affix left-3.5 size-4" aria-hidden="true" />
          <input
            {...fieldAttributes(id, undefined, error)}
            ref={input}
            className="field-control pr-12 pl-10"
            role="combobox"
            type="text"
            required
            autoComplete="off"
            spellCheck={false}
            placeholder="Cari kota atau provinsi"
            aria-autocomplete="list"
            aria-expanded={open}
            aria-controls={open ? listId : undefined}
            aria-activedescendant={activeId}
            value={popup?.query ?? selected?.name ?? ''}
            onFocus={(event) => event.currentTarget.select()}
            onClick={(event) => {
              if (!popup) {
                event.currentTarget.select();
                setPopup({ activeIndex: selectedIndex < 0 ? undefined : selectedIndex });
              }
            }}
            onChange={(event) => {
              results.current?.scrollTo(0, 0);
              setPopup({ query: event.target.value });
            }}
            onBlur={() => setPopup(undefined)}
            onKeyDown={handleKeyDown}
          />
          {selected ? (
            <button
              type="button"
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-muted hover:text-ink"
              aria-label="Hapus pilihan lokasi"
              onClick={() => {
                onChange('');
                input.current?.focus();
                setPopup({ query: '' });
              }}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : (
            <ChevronDown className="input-affix right-3.5 size-4" aria-hidden="true" />
          )}
        </div>
        <p className="sr-only" role="status">
          {open && (matches.length ? `${matches.length} lokasi ditemukan.` : emptyMessage)}
        </p>
        {open && (
          <div
            ref={menu}
            className="relative z-20 mt-1.5 overflow-hidden rounded-lg border border-control-line bg-panel sm:absolute sm:inset-x-0 sm:top-full sm:data-above:top-auto sm:data-above:bottom-[calc(100%+0.375rem)] sm:data-above:mt-0"
          >
            {matches.length === 0 && (
              <p className="px-3 py-3 text-sm text-muted" aria-hidden="true">
                {emptyMessage}
              </p>
            )}
            <div id={listId} role="listbox" aria-label="Pilihan kota dan kabupaten">
              {matches.length > 0 && (
                <div
                  ref={results}
                  className="max-h-[min(14rem,36dvh)] overflow-y-auto overscroll-contain"
                  tabIndex={-1}
                >
                  {matches.map(renderOption)}
                </div>
              )}
              <div className="border-t border-line text-good">
                {renderOption(manualOption, matches.length)}
              </div>
            </div>
          </div>
        )}
      </div>
    </Field>
  );
}
