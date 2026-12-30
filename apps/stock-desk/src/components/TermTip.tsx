"use client";

import { useEffect, useRef, useState } from "react";
import { GLOSSARY } from "@/lib/glossary";

export function TermTip({ term, iconOnly = false, align = "start" }: { term: string; iconOnly?: boolean; align?: "start" | "end" }) {
  const [open, setOpen] = useState(false);
  const pinned = useRef(false);
  const root = useRef<HTMLSpanElement>(null);
  const text = GLOSSARY[term];

  useEffect(() => {
    if (!open) return;
    function closeIfOutside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) {
        pinned.current = false;
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", closeIfOutside);
    return () => document.removeEventListener("pointerdown", closeIfOutside);
  }, [open]);

  if (!text) return iconOnly ? null : <span>{term}</span>;

  return (
    <span ref={root} className="relative inline-flex items-center gap-1">
      {iconOnly ? null : <span>{term}</span>}
      <button
        type="button"
        className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-white/15 text-[10px] text-slate-400"
        aria-label={`${term}的大白话解释`}
        onPointerDown={(event) => event.stopPropagation()}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((value) => {
            const next = !value;
            pinned.current = next;
            return next;
          });
        }}
        onMouseEnter={() => {
          if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) setOpen(true);
        }}
        onMouseLeave={() => {
          if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
          if (!pinned.current) setOpen(false);
        }}
      >
        ?
      </button>
      {open ? (
        <span className={`absolute top-5 z-30 w-64 rounded-md border border-white/10 bg-[#111824] p-3 text-xs leading-5 text-slate-200 shadow-2xl ${align === "end" ? "right-0" : "left-0"}`}>
          <span className="mb-1 block text-[11px] text-sky-300">大白话解释</span>
          {text}
        </span>
      ) : null}
    </span>
  );
}
