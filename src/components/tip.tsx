"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const MARGIN = 8;

/**
 * A term with a dotted underline that shows a short definition on hover, keyboard focus or tap.
 *
 * The tooltip only exists while open and is portalled to <body> with fixed positioning, so a scrolling
 * table or card can never clip it, and a hidden tooltip can never widen the page on phones. It is
 * clamped inside the viewport and flips above the term when there is no room below.
 */
export function Tip({ children, tip, align = "center" }: { children: ReactNode; tip: string; align?: "left" | "center" | "right" }) {
  return (
    <Popover content={tip} align={align}
      buttonClassName="inline cursor-help rounded-sm text-left underline decoration-faint decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-accent [font:inherit] [letter-spacing:inherit] [text-transform:inherit]">
      {children}
    </Popover>
  );
}

/** The engine behind Tip, for custom triggers (chart dots) and rich content. */
export function Popover({
  children, content, align = "center", buttonClassName, label, width = "w-64",
}: {
  children: ReactNode; content: ReactNode; align?: "left" | "center" | "right"; buttonClassName: string; label?: string; width?: string;
}) {
  const id = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      if (!btn.current || !box.current) return;
      const b = btn.current.getBoundingClientRect();
      const t = box.current.getBoundingClientRect();
      const vw = document.documentElement.clientWidth, vh = window.innerHeight;
      let left = align === "left" ? b.left : align === "right" ? b.right - t.width : b.left + b.width / 2 - t.width / 2;
      left = Math.max(MARGIN, Math.min(left, vw - t.width - MARGIN));
      let top = b.bottom + 8;
      if (top + t.height > vh - MARGIN && b.top - 8 - t.height > MARGIN) top = b.top - 8 - t.height;
      setPos({ top, left });
    };
    place();
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
    };
  }, [open, align]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !btn.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <>
      <button
        ref={btn}
        type="button"
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(true)}
        aria-label={label}
        className={buttonClassName}
      >
        {children}
      </button>
      {open &&
        createPortal(
          <div
            ref={box}
            role="tooltip"
            id={id}
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, maxWidth: `calc(100vw - ${MARGIN * 2}px)` }}
            className={`pointer-events-none fixed z-50 ${width} rounded-lg bg-ink px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-white shadow-lg`}
          >
            {content}
          </div>,
          document.body,
        )}
    </>
  );
}
