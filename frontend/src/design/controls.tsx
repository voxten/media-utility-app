// Buttons, switches, sliders and pickers used by every page.

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { CheckIcon, ChevronsUpDownIcon } from "./icons";

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

/* ---------- Buttons, Kbd ---------- */

export interface UiButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** "accent" starts the tool's work, "danger" deletes. */
  variant?: "primary" | "accent" | "danger" | "secondary" | "ghost" | "subtle";
  size?: "sm" | "md" | "lg";
  block?: boolean;
  iconOnly?: boolean;
}

export function UiButton({
  variant = "secondary",
  size = "md",
  block,
  iconOnly,
  className,
  type = "button",
  ...rest
}: UiButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        "ui-btn",
        `ui-btn-${variant}`,
        `ui-btn-${size}`,
        block && "ui-btn-block",
        iconOnly && "ui-btn-icon",
        className,
      )}
      {...rest}
    />
  );
}

export function UiKbd({ children, onDark }: { children: ReactNode; onDark?: boolean }) {
  return <span className={cx("ui-kbd", onDark && "ui-kbd-on-dark")}>{children}</span>;
}

/** State of a listed thing, e.g. an installed add-on: the icon carries the colour, the text says it. */
export function UiStatus({ tone, icon, children }: { tone?: "ok" | "warning" | "error"; icon?: ReactNode; children: ReactNode }) {
  return (
    <span className={cx("ui-status", tone && `is-${tone}`)}>
      {icon}
      {children}
    </span>
  );
}

/** Thin progress bar; `percent` is null while the amount of work is not known. */
export function UiProgress({ percent, label, className }: { percent: number | null; label?: string; className?: string }) {
  return (
    <span
      className={cx("ui-progress", percent == null && "is-indeterminate", className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent == null ? undefined : Math.round(percent)}
    >
      <span style={percent == null ? undefined : { width: `${percent}%` }} />
    </span>
  );
}

/* ---------- Form Controls ---------- */

export function UiSegmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="ui-segmented" role="tablist" aria-label={ariaLabel}>
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="tab"
          aria-selected={value === opt.value}
          className={cx("ui-segmented-btn", value === opt.value && "is-active")}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function UiPillGroup<T extends string>({
  options,
  value,
  onChange,
  size = "md",
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (next: T) => void;
  size?: "sm" | "md";
}) {
  return (
    <div className="ui-pills">
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          aria-pressed={value === opt.value}
          className={cx("ui-chip", size === "sm" && "is-sm", value === opt.value && "is-active")}
          onClick={() => onChange(opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function UiSlider({
  label,
  ariaLabel,
  value,
  min,
  max,
  step = 1,
  disabled,
  format,
  onChange,
}: {
  label: ReactNode;
  /** Name for screen readers when `label` is not plain text. */
  ariaLabel?: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  format?: (val: number) => string;
  onChange: (next: number) => void;
}) {
  return (
    <div className="ui-slider-wrap">
      <div className="ui-slider-head">
        <span className="ui-slider-label">{label}</span>
        <span className="ui-slider-val">{format ? format(value) : value}</span>
      </div>
      <input
        className="ui-slider"
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel ?? (typeof label === "string" ? label : undefined)}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function UiSwitchControl({
  checked,
  onChange,
  ariaLabel,
  id,
  disabled,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  id?: string;
  disabled?: boolean;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className={cx("ui-switch", checked && "is-on")}
      onClick={() => onChange(!checked)}
    >
      <span className="ui-switch-thumb" />
    </button>
  );
}

const normalizeOptionText = (s: string) =>
  s.toLocaleLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");

export interface UiSelectOption<T extends string = string> {
  value: T;
  label: string;
  keywords?: string;
  disabled?: boolean;
}

export function UiSelect<T extends string>({
  options,
  value,
  onChange,
  searchable = false,
  placeholder,
  disabled,
  className,
  ariaLabel,
  prefix,
  variant = "default",
  align = "right",
}: {
  options: UiSelectOption<T>[];
  value: T | null | undefined;
  onChange: (next: T) => void;
  searchable?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  prefix?: string;
  variant?: "default" | "quiet";
  align?: "left" | "right";
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [highlighted, setHighlighted] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);

  const visible = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const q = normalizeOptionText(query.trim());
    return options.filter((o) =>
      normalizeOptionText(`${o.label} ${o.keywords ?? ""} ${o.value}`).includes(q),
    );
  }, [options, query, searchable]);

  const close = (restoreFocus = false) => {
    setOpen(false);
    setQuery("");
    if (restoreFocus) triggerRef.current?.focus();
  };

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 168);
    const maxWidth = Math.min(340, window.innerWidth - 16);
    const style: CSSProperties = { minWidth, maxWidth };
    if (align === "left") {
      style.left = Math.max(8, Math.min(rect.left, window.innerWidth - minWidth - 8));
    } else if (rect.right - minWidth >= 8) {
      style.right = Math.max(8, window.innerWidth - rect.right);
    } else {
      style.left = Math.max(8, Math.min(rect.left, window.innerWidth - minWidth - 8));
    }
    const spaceBelow = window.innerHeight - rect.bottom;
    if (spaceBelow < 240 && rect.top > 240) {
      style.bottom = window.innerHeight - rect.top + 5;
    } else {
      style.top = rect.bottom + 5;
    }
    setMenuStyle(style);
  }, [open, visible.length, align]);

  useEffect(() => {
    if (!open) return;
    const selectedIdx = visible.findIndex((o) => o.value === value && !o.disabled);
    const firstEnabled = visible.findIndex((o) => !o.disabled);
    setHighlighted(selectedIdx >= 0 ? selectedIdx : Math.max(0, firstEnabled));
    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- initialize highlight only when menu opens
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      close(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close(true);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlighted((cur) => {
          for (let step = 1; step <= visible.length; step++) {
            const idx = (cur + step) % visible.length;
            if (!visible[idx]?.disabled) return idx;
          }
          return cur;
        });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlighted((cur) => {
          for (let step = 1; step <= visible.length; step++) {
            const idx = (cur - step + visible.length) % visible.length;
            if (!visible[idx]?.disabled) return idx;
          }
          return cur;
        });
      } else if (e.key === "Enter" && visible[highlighted] && !visible[highlighted].disabled) {
        e.preventDefault();
        onChange(visible[highlighted].value);
        close(true);
      }
    };
    const onScroll = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      close(false);
    };
    const onResize = () => close(false);

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, visible, highlighted, onChange]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        className={cx("ui-select-trigger", variant === "quiet" && "is-quiet", open && "is-open", className)}
        onClick={() => (open ? close(false) : setOpen(true))}
      >
        <span className="ui-row" style={{ gap: 5, minWidth: 0 }}>
          {prefix && <span className="ui-select-prefix">{prefix}</span>}
          <span className="ui-select-value">{selected?.label ?? placeholder ?? "—"}</span>
        </span>
        <ChevronsUpDownIcon size={13} className="ui-select-chevron" />
      </button>
      {open &&
        menuStyle &&
        createPortal(
          <div ref={menuRef} className="ui-select-menu" style={menuStyle} role="listbox" aria-label={ariaLabel}>
            {searchable && (
              <input
                ref={searchRef}
                className="ui-select-search"
                value={query}
                placeholder={t("common.search")}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setHighlighted(0);
                }}
              />
            )}
            <div className="ui-select-list">
              {visible.length === 0 ? (
                <div className="ui-select-empty">{t("common.noResults")}</div>
              ) : (
                visible.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      className={cx(
                        "ui-select-option",
                        isSelected && "is-selected",
                        idx === highlighted && "is-highlighted",
                      )}
                      onMouseEnter={() => setHighlighted(idx)}
                      onClick={() => {
                        onChange(opt.value);
                        close(true);
                      }}
                    >
                      <span className="ui-truncate">{opt.label}</span>
                      {isSelected && <CheckIcon size={13} className="ui-select-check" />}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
