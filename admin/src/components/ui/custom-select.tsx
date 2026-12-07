"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LuCheck, LuChevronDown } from "react-icons/lu";

export type SelectOption = {
  label: string;
  value: string;
};

type CustomSelectProps = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
};

export default function CustomSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Select an option",
  disabled = false,
}: CustomSelectProps) {
  const id = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedIndex = options.findIndex((option) => option.value === value);

  const selectedOption = options[selectedIndex];

  function openMenu() {
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  }

  function selectOption(option: SelectOption) {
    onChange(option.value);
    setOpen(false);
    triggerRef.current?.focus();
  }

  useEffect(() => {
    if (!open) return;

    function handleOutsideClick(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();

      if (!open) {
        openMenu();
      } else {
        setActiveIndex((current) => Math.min(current + 1, options.length - 1));
      }
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();

      if (!open) {
        openMenu();
      } else {
        setActiveIndex((current) => Math.max(current - 1, 0));
      }
    }

    if (event.key === "Home" && open) {
      event.preventDefault();
      setActiveIndex(0);
    }

    if (event.key === "End" && open) {
      event.preventDefault();
      setActiveIndex(options.length - 1);
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();

      if (!open) {
        openMenu();
      } else if (options[activeIndex]) {
        selectOption(options[activeIndex]);
      }
    }

    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative min-w-0">
      <label
        id={`${id}-label`}
        className="mb-2 block text-[10px] font-bold uppercase tracking-[0.16em] text-[#85857e]"
      >
        {label}
      </label>

      <button
        ref={triggerRef}
        type="button"
        role="combox"
        disabled={disabled || options.length === 0}
        aria-labelledby={`${id}-label`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-listbox`}
        aria-activedescendant={open ? `${id}-option-${activeIndex}` : undefined}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            openMenu();
          }
        }}
        onKeyDown={handleTriggerKeyDown}
        className={`group flex h-12 w-full items-center justify-between gap-3 border bg-white rounded-xl cursor-pointer px-3.5 text-left transition-all duration-200 ${
          open
            ? "border-[#171717] ring-1 ring-[#171717]/10"
            : "border-[#e5e5e0] hover:border-[#aaa9a1]"
        } disabled:cursor-not-allowed disabled:opacity-50`}
      >
        <span className="truncate text-xs font-semibold text-[#252521]">
          {selectedOption?.label ?? placeholder}
        </span>

        <LuChevronDown
          aria-hidden="true"
          size={16}
          className={`shrink-0 text-[#85857e] transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          id={`${id}-listbox`}
          role="listbox"
          aria-labelledby={`${id}-label`}
          className="absolute left-0 top-[calc(100%+7px)] z-50 max-h-64 w-full overflow-y-auto border border-[#e5e5e0] bg-white py-1 shadow-[0_12px_35px_rgba(0,0,0,0.10)] rounded-xl"
        >
          {options.map((option, index) => {
            const selected = option.value === value;
            const active = index === activeIndex;

            return (
              <button
                key={option.value}
                id={`${id}-option-${index}`}
                type="button"
                role="option"
                aria-selected={selected}
                tabIndex={-1}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectOption(option)}
                className={`flex min-h-10 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  active ? "bg-[#f5f5f2]" : "bg-white hover:bg-[#f8f8f6]"
                }`}
              >
                <span
                  className={`text-xs ${
                    selected
                      ? "font-bold text-[#171717]"
                      : "font-medium text-[#5f5f5a]"
                  }`}
                >
                  {option.label}
                </span>

                {selected && (
                  <LuCheck
                    aria-hidden="true"
                    size={15}
                    className="shrink-0 text-[#171717]"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
