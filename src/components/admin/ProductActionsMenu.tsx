"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Eye, History, Pencil, Trash2 } from "lucide-react";

interface Props {
  onView: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onStockHistory: () => void;
}

const MENU_WIDTH = 200;

/** "Actions" button with a dropdown. The menu is drawn in a portal so the table's scroll box cannot cut it off. */
export default function ProductActionsMenu({ onView, onEdit, onDelete, onStockHistory }: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const place = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuHeight = menuRef.current?.offsetHeight ?? 180;
    const below = rect.bottom + 4;
    const top = below + menuHeight > window.innerHeight ? Math.max(8, rect.top - menuHeight - 4) : below;
    const left = Math.min(Math.max(8, rect.left), window.innerWidth - MENU_WIDTH - 8);
    setPos({ top, left });
  };

  useEffect(() => {
    if (!open) return;
    place();
    const close = (e: Event) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onMove = () => setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onMove, true);
    window.addEventListener("resize", onMove);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onMove, true);
      window.removeEventListener("resize", onMove);
    };
  }, [open]);

  const item = (label: string, Icon: typeof Eye, action: () => void, danger = false) => (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        setOpen(false);
        action();
      }}
      className={`flex w-full items-center gap-3 px-4 py-2 text-left text-sm transition-colors ${
        danger ? "text-red-600 hover:bg-red-50" : "text-gray-700 hover:bg-gray-50"
      }`}
    >
      <Icon size={16} className={danger ? "text-red-500" : "text-gray-500"} />
      {label}
    </button>
  );

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:opacity-90"
      >
        Actions <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ top: pos.top, left: pos.left, width: MENU_WIDTH }}
            className="fixed z-[90] overflow-hidden rounded-xl border border-gray-200 bg-white py-1 shadow-xl"
          >
            {item("View", Eye, onView)}
            {item("Edit", Pencil, onEdit)}
            {item("Delete", Trash2, onDelete, true)}
            <div className="my-1 border-t border-gray-100" />
            {item("Product stock history", History, onStockHistory)}
          </div>,
          document.body,
        )}
    </>
  );
}
