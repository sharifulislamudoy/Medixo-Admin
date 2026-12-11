"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import {
  ChevronRight, Copy, Folder, FolderPlus, ImageIcon, Images, Loader2, RefreshCw, Search, Trash2, Upload, X,
} from "lucide-react";

export type MediaItem = {
  id: string;
  url: string;
  publicId: string | null;
  fileName: string;
  format: string | null;
  width: number | null;
  height: number | null;
  bytes: number | null;
  folderId: string | null;
  createdAt: string;
  usage: number;
};

type MediaFolder = { id: string; name: string; mediaCount: number; folderCount: number };

type MediaPage = {
  breadcrumb: { id: string; name: string }[];
  folders: MediaFolder[];
  items: MediaItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  /** URL that is currently set on the form, so it shows as selected when visible. */
  currentUrl?: string;
}

const PAGE_SIZE = 25;
// Vercel limits a request body to ~4.5 MB, so every file is sent in its own request and capped at 4 MB.
const MAX_FILE_BYTES = 4 * 1024 * 1024;

async function readError(res: Response, fallback: string) {
  const data = await res.json().catch(() => null);
  const message = data?.message ?? data?.error;
  return Array.isArray(message) ? message.join(", ") : message || fallback;
}

function formatBytes(bytes: number | null) {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function pageList(current: number, total: number): (number | "...")[] {
  if (total <= 12) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, 2, total - 1, total, current - 1, current, current + 1]);
  for (let p = 1; p <= Math.min(10, total); p++) if (current <= 6) pages.add(p);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const out: (number | "...")[] = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push("...");
    out.push(p);
  });
  return out;
}

export default function MediaLibraryModal({ isOpen, onClose, onSelect, currentUrl }: Props) {
  const [mounted, setMounted] = useState(false);
  const [folderId, setFolderId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [data, setData] = useState<MediaPage | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [newFolderOpen, setNewFolderOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [deleting, setDeleting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => setMounted(true), []);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
      if (folderId) params.set("folderId", folderId);
      if (search) params.set("q", search);
      const res = await fetch(`/api/admin/media?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error(await readError(res, "Failed to load media"));
      const json: MediaPage = await res.json();
      setData(json);
      setSelected((prev) => {
        if (prev) return json.items.find((i) => i.id === prev.id) ?? prev;
        return json.items.find((i) => i.url === currentUrl) ?? null;
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load media");
    } finally {
      setLoading(false);
    }
  }, [page, folderId, search, currentUrl]);

  useEffect(() => { if (isOpen) load(); }, [isOpen, load]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const openFolder = (id: string | null) => {
    setFolderId(id);
    setPage(1);
    setSearchInput("");
    setSearch("");
    setSelected(null);
  };

  const handleUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files);
    const tooBig = list.filter((f) => f.size > MAX_FILE_BYTES);
    if (tooBig.length) toast.error(`${tooBig.map((f) => f.name).join(", ")}: max 4 MB per image`);
    const valid = list.filter((f) => f.size <= MAX_FILE_BYTES && f.type.startsWith("image/"));
    if (!valid.length) return;

    setUploading({ done: 0, total: valid.length });
    let firstUploaded: MediaItem | null = null;
    let failed = 0;
    for (const file of valid) {
      const form = new FormData();
      form.append("files", file);
      if (folderId) form.append("folderId", folderId);
      try {
        const res = await fetch("/api/admin/media/upload", { method: "POST", body: form });
        if (!res.ok) throw new Error(await readError(res, `Upload failed: ${file.name}`));
        const json: { items: MediaItem[] } = await res.json();
        firstUploaded ??= json.items[0] ?? null;
      } catch (e) {
        failed++;
        toast.error(e instanceof Error ? e.message : `Upload failed: ${file.name}`);
      }
      setUploading((u) => (u ? { ...u, done: u.done + 1 } : u));
    }
    setUploading(null);
    if (fileInput.current) fileInput.current.value = "";
    if (valid.length - failed > 0) toast.success(`${valid.length - failed} image(s) uploaded`);
    if (firstUploaded) setSelected(firstUploaded);
    setSearchInput("");
    setSearch("");
    if (page === 1) load(); else setPage(1);
  };

  const createFolder = async () => {
    const name = newFolderName.trim();
    if (!name) return;
    const res = await fetch("/api/admin/media/folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, parentId: folderId }),
    });
    if (!res.ok) return toast.error(await readError(res, "Failed to create folder"));
    toast.success("Folder created");
    setNewFolderName("");
    setNewFolderOpen(false);
    load();
  };

  const deleteFolder = async (folder: MediaFolder) => {
    if (!window.confirm(`Delete empty folder "${folder.name}"?`)) return;
    const res = await fetch(`/api/admin/media/folders/${folder.id}`, { method: "DELETE" });
    if (!res.ok) return toast.error(await readError(res, "Failed to delete folder"));
    toast.success("Folder deleted");
    load();
  };

  const deleteImage = async () => {
    if (!selected || !window.confirm(`Delete "${selected.fileName}" permanently from Cloudinary?`)) return;
    setDeleting(true);
    const res = await fetch(`/api/admin/media/${selected.id}`, { method: "DELETE" });
    setDeleting(false);
    if (!res.ok) return toast.error(await readError(res, "Failed to delete image"));
    toast.success("Image deleted");
    setSelected(null);
    load();
  };

  const insert = (item: MediaItem | null = selected) => {
    if (!item) return toast.error("Select an image first");
    onSelect(item.url);
    onClose();
  };

  if (!mounted || !isOpen) return null;

  const from = data && data.total ? (data.page - 1) * data.limit + 1 : 0;
  const to = data ? Math.min(data.page * data.limit, data.total) : 0;
  const showFolders = page === 1 && (data?.folders.length ?? 0) > 0;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-2 sm:p-6" onMouseDown={onClose}>
      <div
        className="relative flex h-full max-h-[92vh] w-full max-w-7xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Media Library"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-gray-800">
            <Images size={22} className="text-[#156A98]" /> Media Library
          </h2>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X size={22} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          {/* Left: browser */}
          <div className="flex min-w-0 flex-1 flex-col border-r">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-2 border-b px-4 py-3">
              <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => handleUpload(e.target.files)} />
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                disabled={!!uploading}
                className="flex items-center gap-2 rounded-lg bg-[#156A98] px-4 py-2 text-sm font-medium text-white hover:bg-[#125a82] disabled:opacity-60"
              >
                {uploading ? <Loader2 size={16} className="animate-spin" /> : <Upload size={16} />}
                {uploading ? `Uploading ${uploading.done}/${uploading.total}` : "Upload"}
              </button>
              <button
                type="button"
                onClick={() => setNewFolderOpen((v) => !v)}
                title="New folder"
                className="rounded-lg bg-[#156A98] p-2.5 text-white hover:bg-[#125a82]"
              >
                <FolderPlus size={16} />
              </button>
              <button type="button" onClick={load} title="Refresh" className="rounded-lg bg-[#156A98] p-2.5 text-white hover:bg-[#125a82]">
                <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
              </button>

              {newFolderOpen && (
                <div className="flex items-center gap-2">
                  <input
                    autoFocus
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); createFolder(); } }}
                    placeholder="Folder name"
                    maxLength={60}
                    className="w-40 rounded-lg border border-gray-300 px-3 py-2 text-sm text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]"
                  />
                  <button type="button" onClick={createFolder} className="rounded-lg bg-[#0F9D8F] px-3 py-2 text-sm font-medium text-white">
                    Create
                  </button>
                </div>
              )}

              <div className="relative ml-auto w-full sm:w-72">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search in current folder"
                  className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-3 text-sm text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]"
                />
              </div>
            </div>

            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-1 border-b px-4 py-2.5 text-sm text-gray-600">
              <button type="button" onClick={() => openFolder(null)} className="flex items-center gap-1.5 hover:text-[#156A98]">
                <ImageIcon size={16} /> All Media
              </button>
              {data?.breadcrumb.map((b) => (
                <span key={b.id} className="flex items-center gap-1">
                  <ChevronRight size={14} className="text-gray-400" />
                  <button type="button" onClick={() => openFolder(b.id)} className="hover:text-[#156A98]">{b.name}</button>
                </span>
              ))}
            </div>

            {/* Grid */}
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              {loading && !data ? (
                <div className="flex h-full items-center justify-center text-gray-500"><Loader2 className="animate-spin" /></div>
              ) : !data || (!data.items.length && !showFolders) ? (
                <div className="flex h-full flex-col items-center justify-center gap-2 text-gray-500">
                  <ImageIcon size={40} className="text-gray-300" />
                  <p>{search ? "No image matches your search" : "This folder is empty"}</p>
                  {!search && (
                    <button type="button" onClick={() => fileInput.current?.click()} className="text-sm font-medium text-[#156A98] hover:underline">
                      Upload images
                    </button>
                  )}
                </div>
              ) : (
                <div className={`grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 ${loading ? "opacity-60" : ""}`}>
                  {showFolders && data.folders.map((f) => (
                    <div
                      key={f.id}
                      onClick={() => openFolder(f.id)}
                      className="group relative cursor-pointer rounded-lg border border-gray-200 p-2 hover:border-[#156A98]"
                    >
                      <div className="flex aspect-[4/3] items-center justify-center rounded bg-gray-50">
                        <Folder size={64} className="fill-red-500 text-red-500" />
                      </div>
                      <p className="mt-2 truncate text-center text-sm text-gray-700">{f.name} ({f.mediaCount})</p>
                      {!f.mediaCount && !f.folderCount && (
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); deleteFolder(f); }}
                          className="absolute right-2 top-2 hidden rounded bg-white p-1 text-red-500 shadow group-hover:block"
                          title="Delete empty folder"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}

                  {data.items.map((item) => {
                    const active = selected?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => setSelected(item)}
                        onDoubleClick={() => insert(item)}
                        className={`relative cursor-pointer rounded-lg border p-2 transition ${active ? "border-[#156A98] ring-2 ring-[#156A98]" : "border-gray-200 hover:border-[#156A98]"}`}
                      >
                        <span className={`absolute left-3 top-3 z-10 rounded-full bg-white px-1.5 text-xs font-semibold shadow ${item.usage ? "text-green-600" : "text-gray-400"}`} title="Used in">
                          {item.usage}
                        </span>
                        <div className="flex aspect-[4/3] items-center justify-center overflow-hidden rounded bg-gray-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={item.url} alt={item.fileName} loading="lazy" className="h-full w-full object-contain" />
                        </div>
                        <p className="mt-2 truncate text-center text-sm text-gray-700" title={item.fileName}>{item.fileName}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pagination */}
            {data && data.total > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-3 border-t px-4 py-3">
                <span className="text-sm text-gray-600">Showing {from} to {to} of {data.total} Entries</span>
                {data.totalPages > 1 && (
                  <div className="flex overflow-hidden rounded-md border text-sm">
                    <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-3 py-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-40">«</button>
                    {pageList(page, data.totalPages).map((p, i) =>
                      p === "..." ? (
                        <span key={`e${i}`} className="border-l px-3 py-1.5 text-gray-400">…</span>
                      ) : (
                        <button
                          type="button"
                          key={p}
                          onClick={() => setPage(p)}
                          className={`border-l px-3 py-1.5 ${p === page ? "bg-[#156A98] text-white" : "text-gray-700 hover:bg-gray-100"}`}
                        >
                          {p}
                        </button>
                      ),
                    )}
                    <button type="button" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)} className="border-l px-3 py-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-40">»</button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: preview */}
          <aside className="hidden w-72 shrink-0 flex-col overflow-y-auto p-4 md:flex">
            {selected ? (
              <>
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border bg-gray-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={selected.url} alt={selected.fileName} className="h-full w-full object-contain" />
                </div>
                <dl className="mt-4 space-y-2 text-sm">
                  <div><dt className="text-gray-500">Name</dt><dd className="break-all font-medium text-gray-800">{selected.fileName}</dd></div>
                  <div className="flex gap-6">
                    <div><dt className="text-gray-500">Size</dt><dd className="text-gray-800">{formatBytes(selected.bytes)}</dd></div>
                    <div><dt className="text-gray-500">Dimensions</dt><dd className="text-gray-800">{selected.width && selected.height ? `${selected.width} × ${selected.height}` : "—"}</dd></div>
                  </div>
                  <div><dt className="text-gray-500">Used in</dt><dd className="text-gray-800">{selected.usage} place(s)</dd></div>
                </dl>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => { navigator.clipboard.writeText(selected.url); toast.success("URL copied"); }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    <Copy size={14} /> Copy URL
                  </button>
                  <button
                    type="button"
                    onClick={deleteImage}
                    disabled={deleting || selected.usage > 0}
                    title={selected.usage > 0 ? "Image is in use" : "Delete image"}
                    className="flex items-center justify-center rounded-lg border border-red-200 px-3 py-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-gray-400">
                <ImageIcon size={72} className="mb-2 text-[#156A98]/80" />
                Select an image to preview
              </div>
            )}
          </aside>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t px-5 py-3">
          {selected && <span className="mr-auto truncate text-sm text-gray-500 md:hidden">{selected.fileName}</span>}
          <button type="button" onClick={onClose} className="rounded-lg bg-gray-500 px-5 py-2 font-medium text-white hover:bg-gray-600">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => insert()}
            disabled={!selected}
            className="rounded-lg bg-[#156A98] px-5 py-2 font-medium text-white hover:bg-[#125a82] disabled:opacity-50"
          >
            Insert
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
