import type { ReactNode } from "react";

const hash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return `tip-${(h >>> 0).toString(36)}`;
};

/**
 * A term with a dotted underline that shows a short definition on hover, keyboard focus or tap.
 * CSS only (no client JS). Use sparingly: only where a label or number isn't obvious at a glance.
 */
export function Tip({ children, tip, align = "center" }: { children: ReactNode; tip: string; align?: "left" | "center" | "right" }) {
  const id = hash(tip);
  const pos = align === "left" ? "left-0" : align === "right" ? "right-0" : "left-1/2 -translate-x-1/2";
  return (
    <span className="group/tip relative inline-block">
      <button type="button" aria-describedby={id}
        className="cursor-help rounded-sm text-left underline decoration-faint decoration-dotted underline-offset-4 outline-none focus-visible:ring-2 focus-visible:ring-accent [font:inherit] [letter-spacing:inherit] [text-transform:inherit]">
        {children}
      </button>
      <span role="tooltip" id={id}
        className={`pointer-events-none invisible absolute top-full z-40 mt-2 w-64 rounded-lg bg-ink px-3 py-2 text-left text-xs font-normal normal-case leading-relaxed tracking-normal text-white opacity-0 shadow-lg transition-opacity group-hover/tip:visible group-hover/tip:opacity-100 group-focus-within/tip:visible group-focus-within/tip:opacity-100 ${pos}`}>
        {tip}
      </span>
    </span>
  );
}
