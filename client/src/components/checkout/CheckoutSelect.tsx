"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { FiSearch } from "react-icons/fi";

import { MdCheck, MdExpandMore, MdSearch } from "react-icons/md";

export type CheckoutOption = {
  value: string;
  label: string;
  secondaryLabel?: string;
};

type CheckoutSelectProps = {
  
  placeholder: string;
  value: string;
  options: CheckoutOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  emptyMessage?: string;
};

export default function CheckoutSelect({
 
  placeholder,
  value,
  options,
  onChange,
  disabled = false,
  emptyMessage = "No matching locations found.",
}: CheckoutSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const id = useId();
  const listboxId = `${id}-listbox`;

  const selected = options.find((option) => option.value === value);

  const filteredOptions = options.filter((option) => {
    const query = search.trim().toLocaleLowerCase();

    if (!query) return true;

    return `${option.label} ${option.secondaryLabel ?? ""}`
      .toLocaleLowerCase()
      .includes(query);
  });

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setSearch("");
      }
    };

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setSearch("");
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);

    searchRef.current?.focus();

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const chooseOption = (option: CheckoutOption) => {
    onChange(option.value);
    setOpen(false);
    setSearch("");
    triggerRef.current?.focus();
  };

  const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) =>
        Math.min(current + 1, filteredOptions.length - 1),
      );
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
    }

    if (event.key === "Enter" && filteredOptions[activeIndex]) {
      event.preventDefault();
      chooseOption(filteredOptions[activeIndex]);
    }
  };

  return (
    <div ref={rootRef} className="relative min-w-0">

      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((current) => !current)}
        className={`sepy-checkout-select flex min-h-11 w-full items-center justify-between gap-3 border bg-white px-4 text-left font-bold transition-all duration-200 ${
          open
            ? "border-[#44443d] shadow-[0_0_0_1px_#252520]"
            : "border-border hover:border-[#999991]"
        } disabled:cursor-not-allowed disabled:bg-[#f6f6f3] disabled:opacity-60`}
      >
        <span className="min-w-0">
          <span
            className={`block truncate text-[13px] ${
              selected ? "font-bold text-[#20201c]" : "text-[#5f5f5a]"
            }`}
          >
            {selected?.label ?? placeholder}
          </span>

          {selected?.secondaryLabel && (
            <span className="mt-0.5 block truncate text-[10px] font-semibold text-[#383835]">
              {selected.secondaryLabel}
            </span>
          )}
        </span>

        <MdExpandMore
          size={20}
          aria-hidden="true"
          className={`shrink-0 text-[#66665e] transition-transform duration-300 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden border border-[#e4e4de] bg-white shadow-[0_14px_40px_rgba(0,0,0,0.11)]">
          <div className="border-b border-[#eeeeea] p-3">
            <div className="flex h-10 items-center gap-2 border border-[#e5e5df] px-3 focus-within:border-[#77776e]">
              <FiSearch
                size={17}
                aria-hidden="true"
                className="shrink-0 text-[#50504c]"
              />

              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleSearchKeyDown}
                className="w-full border-0 bg-transparent text-[12px] text-[#22221e] font-semibold outline-none placeholder:text-[#868680]"
              />
            </div>
          </div>

          <div
            id={listboxId}
            role="listbox"
            className="max-h-60 overflow-y-auto py-1.5"
          >
            {filteredOptions.length > 0 ? (
              filteredOptions.map((option, index) => {
                const isSelected = option.value === value;
                const isActive = index === activeIndex;

                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => chooseOption(option)}
                    className={`flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors ${
                      isActive || isSelected
                        ? "bg-[#f6f6f3]"
                        : "bg-white hover:bg-[#f9f9f7]"
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[12px] font-semibold text-[#141412]">
                        {option.label}
                      </span>

                      {option.secondaryLabel && (
                        <span className="mt-0.5 block truncate text-[10px] font-semibold text-[#85857d]">
                          {option.secondaryLabel}
                        </span>
                      )}
                    </span>

                    {isSelected && (
                      <MdCheck
                        size={17}
                        aria-hidden="true"
                        className="shrink-0 text-[#252520]"
                      />
                    )}
                  </button>
                );
              })
            ) : (
              <p className="px-4 py-6 text-center text-[11px] font-medium text-[#4d4d48]">
                {emptyMessage}
              </p>
            )}
          </div>

          <div className="border-t border-[#eeeeea] px-4 py-2">
            <p className="text-[10px] font-medium tracking-wide text-[#3c3c38]">
              {filteredOptions.length} — Location
              {filteredOptions.length === 1 ? "" : "s"} Available
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
