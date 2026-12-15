import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import type { Municipality } from '../../types/database';
import {
  groupMunicipalitiesByZone,
  searchMunicipalities,
} from '../../services/placeSearch';

interface MunicipalityComboboxProps {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (municipalityId: string) => void;
  options: readonly Municipality[];
  invalid?: boolean;
  describedBy?: string;
  error?: string;
}

/**
 * Searchable municipality picker. The learner types a town name or alias and
 * picks a recorded municipality. Only entries from municipalities.json appear;
 * an unknown text never becomes a value.
 */
export function MunicipalityCombobox({
  id,
  label,
  placeholder,
  value,
  onChange,
  options,
  invalid = false,
  describedBy,
  error,
}: MunicipalityComboboxProps) {
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const selected = options.find(
    (municipality) => municipality.municipality_id === value
  );
  const [text, setText] = useState(selected?.municipality_name ?? '');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    setText(selected?.municipality_name ?? '');
  }, [selected?.municipality_name]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
        setText(selected?.municipality_name ?? '');
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open, selected?.municipality_name]);

  const filtered = useMemo(
    () => searchMunicipalities(options, text),
    [options, text]
  );
  const groups = useMemo(
    () => groupMunicipalitiesByZone(filtered),
    [filtered]
  );
  const flat = useMemo(() => groups.flatMap((group) => group.municipalities), [
    groups,
  ]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const active = flat[activeIndex];
    if (!active) return;
    document
      .getElementById(`${id}-option-${active.municipality_id}`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, flat, id, open]);

  const selectMunicipality = (municipality: Municipality) => {
    onChange(municipality.municipality_id);
    setText(municipality.municipality_name);
    setOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIndex(0);
      } else if (flat.length > 0) {
        setActiveIndex((index) => (index + 1) % flat.length);
      }
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (flat.length > 0) {
        setActiveIndex((index) => (index <= 0 ? flat.length - 1 : index - 1));
      }
      return;
    }
    if (event.key === 'Enter' && open && activeIndex >= 0 && flat[activeIndex]) {
      event.preventDefault();
      selectMunicipality(flat[activeIndex]);
      return;
    }
    if (event.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      setText(selected?.municipality_name ?? '');
    }
  };

  const errorId = `${id}-error`;

  return (
    <div>
      <label htmlFor={id} className="block text-xs font-semibold text-slate-600">
        {label} <span className="text-rose-600">*</span>
      </label>
      <div ref={containerRef} className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeIndex >= 0 && flat[activeIndex]
              ? `${id}-option-${flat[activeIndex].municipality_id}`
              : undefined
          }
          aria-invalid={invalid}
          aria-describedby={
            error ? errorId : describedBy ? describedBy : undefined
          }
          autoComplete="off"
          value={text}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          onBlur={(event) => {
            if (containerRef.current?.contains(event.relatedTarget as Node)) return;
            setOpen(false);
            setActiveIndex(-1);
            setText(selected?.municipality_name ?? '');
          }}
          className={`mt-1.5 h-11 w-full rounded-xl border bg-slate-50 pr-9 pl-3 text-sm font-medium text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none ${
            invalid ? 'border-rose-400' : 'border-slate-300'
          }`}
        />
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-slate-400"
          aria-hidden="true"
        />
        {open && (
          <ul
            id={listboxId}
            role="listbox"
            aria-label={label}
            className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
          >
            {groups.length === 0 ? (
              <li role="status" className="px-3 py-2 text-xs text-slate-500">
                No municipality matches “{text.trim()}”.
              </li>
            ) : (
              groups.map((group) => (
                <li key={group.zone} role="presentation">
                  <p
                    className="px-3 pt-2 pb-1 text-[10px] font-bold tracking-wide text-slate-400 uppercase"
                    aria-hidden="true"
                  >
                    {group.zone}
                  </p>
                  <ul role="group" aria-label={group.zone}>
                    {group.municipalities.map((municipality) => {
                      const active =
                        flat[activeIndex]?.municipality_id ===
                        municipality.municipality_id;
                      const isSelected =
                        municipality.municipality_id === value;
                      return (
                        <li
                          key={municipality.municipality_id}
                          id={`${id}-option-${municipality.municipality_id}`}
                          role="option"
                          aria-selected={isSelected}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => selectMunicipality(municipality)}
                          onMouseEnter={() =>
                            setActiveIndex(
                              flat.findIndex(
                                (item) =>
                                  item.municipality_id ===
                                  municipality.municipality_id
                              )
                            )
                          }
                          className={`mx-1 flex min-h-11 cursor-pointer items-center justify-between rounded-lg px-2 py-2.5 text-xs font-medium ${
                            active
                              ? 'bg-teal-50 text-teal-900'
                              : isSelected
                                ? 'bg-slate-50 text-sky-950'
                                : 'text-slate-700'
                          }`}
                        >
                          {municipality.municipality_name}
                          {isSelected && (
                            <span
                              aria-hidden="true"
                              className="text-[10px] font-semibold text-teal-700"
                            >
                              Selected
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {error && (
        <p id={errorId} className="mt-1 text-xs text-rose-700">
          {error}
        </p>
      )}
    </div>
  );
}
