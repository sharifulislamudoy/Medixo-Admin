"use client";
// Admin > Delivery Route: the delivery codes, who has each, and extra codes given to cover for an absent delivery man.
import ResponsiveTable from "@/components/ui/ResponsiveTable";
import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Undo2, UserMinus, UserPlus, Users } from "lucide-react";
import toast from "react-hot-toast";
import Modal from "@/components/ui/Modal";
import AssignBoyToCodeModal from "@/components/admin/delivery/AssignBoyToCodeModal";
import GiveExtraCodeModal, { type Rider } from "@/components/admin/delivery/GiveExtraCodeModal";
import { tk } from "@/components/admin/ReceivePayment";

type Code = { id: string; code: string; users: { id: string; name: string }[] };
type Dialog =
  | { kind: "rename"; code: Code }
  | { kind: "delete"; code: Code }
  | { kind: "unassign"; code: Code; user: { id: string; name: string } }
  | { kind: "takeBack"; rider: Rider; extra: Rider["extra"][number] };

const PATH = "/api/admin/delivery/delivery-codes";
const PRIMARY = "rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white disabled:opacity-50";
const INPUT = "rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#0F9D8F]";
const ACTION = "inline-flex items-center gap-1 text-sm font-medium text-[#156A98] hover:underline";

export default function DeliveryRoutes() {
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [assign, setAssign] = useState<Code | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  // null = closed, "" = open with no delivery man chosen yet
  const [extraFor, setExtraFor] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError("");
    try {
      const [c, r] = await Promise.all([fetch(PATH, { cache: "no-store" }), fetch("/api/admin/delivery/sharing", { cache: "no-store" })]);
      if (!c.ok || !r.ok) throw new Error();
      setCodes(await c.json());
      setRiders(await r.json());
    } catch {
      setError("Could not load delivery codes. Refresh the page to try again.");
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  async function save(url: string, method: string, done: string, data?: object) {
    setBusy(true);
    try {
      const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: data ? JSON.stringify(data) : undefined });
      if (!res.ok) {
        const b = await res.json().catch(() => null);
        throw new Error(b?.error || b?.message || "Update failed");
      }
      toast.success(done);
      setDialog(null);
      await load();
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Connection failed.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const confirmDialog = () => {
    if (!dialog) return;
    if (dialog.kind === "delete") void save(`${PATH}/${dialog.code.id}`, "DELETE", "Delivery code deleted");
    if (dialog.kind === "unassign") void save(`/api/admin/users/${dialog.user.id}/delivery-code`, "PUT", "Delivery man unassigned", { deliveryCodeId: null });
    if (dialog.kind === "takeBack") void save("/api/admin/delivery/sharing", "POST", "Deliveries are back on their route", { riderId: null, orderIds: dialog.extra.orderIds });
  };
  const extras = riders.flatMap((r) => r.extra.map((extra) => ({ rider: r, extra })));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">Delivery Codes</h1>
          <p className="text-sm text-gray-500">Each code belongs to one delivery man. If someone is absent, give their deliveries to another one as an extra code.</p>
        </div>
        <button onClick={() => setExtraFor("")} className={`${PRIMARY} inline-flex items-center gap-2`}>
          <Users size={16} /> Give extra code
        </button>
      </div>

      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget;
          if (await save(PATH, "POST", "Delivery code created", { code: new FormData(form).get("code") })) form.reset();
        }}
      >
        <input className={INPUT} name="code" aria-label="New delivery code" placeholder="New code, e.g. JT-01" required maxLength={32} />
        <button disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50">
          <Plus size={16} /> Create code
        </button>
      </form>

      {error && <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>}

      {extras.length > 0 && (
        <section className="rounded-xl bg-white p-5 shadow">
          <h2 className="font-semibold text-gray-800">Extra codes right now</h2>
          <ul className="mt-2 divide-y divide-gray-200 text-sm">
            {extras.map(({ rider, extra }) => (
              <li key={rider.id + extra.codeId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="text-gray-700">
                  <span className="font-medium text-gray-900">{rider.name}</span> {rider.code && `(${rider.code.code})`} also has{" "}
                  <span className="font-medium text-[#0F9D8F]">{extra.code}</span>: {extra.orderIds.length} delivery(s), {tk(extra.amount)}
                </span>
                <button onClick={() => setDialog({ kind: "takeBack", rider, extra })} className={ACTION}>
                  <Undo2 size={15} /> Take back
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <ResponsiveTable className="w-full min-w-[720px]">
          <thead className="border-b border-gray-200 bg-gray-50">
            <tr className="text-left text-xs font-medium uppercase tracking-wider text-gray-500">
              <th className="px-4 py-3">Code</th>
              <th className="px-4 py-3">Delivery man</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 text-sm">
            {!codes ? (
              <tr><td colSpan={3} className="py-12 text-center text-gray-500">{error ? "—" : "Loading…"}</td></tr>
            ) : codes.length === 0 ? (
              <tr><td colSpan={3} className="py-12 text-center text-gray-500">No delivery codes yet.</td></tr>
            ) : (
              codes.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{c.code}</td>
                  <td className="px-4 py-3 text-gray-700">{c.users.map((u) => u.name).join(", ") || <span className="text-gray-400">Unassigned</span>}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-1">
                      {c.users.length === 0 && (
                        <button disabled={busy} onClick={() => setAssign(c)} className={ACTION}><UserPlus size={15} /> Assign</button>
                      )}
                      {c.users.map((u) => (
                        <span key={u.id} className="flex gap-4">
                          {riders.some((r) => r.id === u.id) && (
                            <button disabled={busy} onClick={() => setExtraFor(u.id)} className={ACTION}><Plus size={15} /> Extra code</button>
                          )}
                          <button disabled={busy} onClick={() => setDialog({ kind: "unassign", code: c, user: u })} className={ACTION}><UserMinus size={15} /> Unassign</button>
                        </span>
                      ))}
                      <button disabled={busy} onClick={() => setDialog({ kind: "rename", code: c })} className="rounded p-1 text-gray-500 hover:bg-gray-100 hover:text-[#156A98]" aria-label={`Rename ${c.code}`} title="Rename"><Pencil size={16} /></button>
                      <button disabled={busy} onClick={() => setDialog({ kind: "delete", code: c })} className="rounded p-1 text-gray-500 hover:bg-rose-50 hover:text-rose-600" aria-label={`Delete ${c.code}`} title="Delete"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </ResponsiveTable>
      </div>

      <Modal isOpen={!!dialog} onClose={() => setDialog(null)}>
        {dialog?.kind === "rename" ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const code = String(new FormData(e.currentTarget).get("code")).trim();
              if (code === dialog.code.code) return setDialog(null);
              void save(`${PATH}/${dialog.code.id}`, "PUT", "Delivery code renamed", { code });
            }}
          >
            <h2 className="text-xl font-bold text-gray-800">Rename {dialog.code.code}</h2>
            <input name="code" aria-label="New name" defaultValue={dialog.code.code} required maxLength={32} autoFocus className={`${INPUT} w-full`} />
            <DialogButtons busy={busy} onClose={() => setDialog(null)} label="Save" />
          </form>
        ) : dialog ? (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); confirmDialog(); }}>
            <h2 className="text-xl font-bold text-gray-800">
              {dialog.kind === "delete" ? `Delete ${dialog.code.code}?` : dialog.kind === "unassign" ? `Unassign ${dialog.user.name} from ${dialog.code.code}?` : `Take ${dialog.extra.code} back from ${dialog.rider.name}?`}
            </h2>
            <p className="text-sm text-gray-600">
              {dialog.kind === "delete"
                ? "Only a code with no orders, customers or delivery man can be deleted."
                : dialog.kind === "unassign"
                  ? "Deliveries under this code will have no delivery man until you assign one or give them to someone."
                  : `${dialog.extra.orderIds.length} unfinished delivery(s) go back to whoever has ${dialog.extra.code}.`}
            </p>
            <DialogButtons busy={busy} onClose={() => setDialog(null)} label={dialog.kind === "delete" ? "Delete" : dialog.kind === "unassign" ? "Unassign" : "Take back"} />
          </form>
        ) : null}
      </Modal>
      <AssignBoyToCodeModal isOpen={!!assign} deliveryCode={assign} onClose={() => setAssign(null)} onSuccess={() => void load()} />
      <GiveExtraCodeModal isOpen={extraFor !== null} riderId={extraFor ?? ""} riders={riders} codes={codes ?? []} onClose={() => setExtraFor(null)} onDone={() => void load()} />
    </div>
  );
}

function DialogButtons({ busy, onClose, label }: { busy: boolean; onClose: () => void; label: string }) {
  return (
    <div className="flex justify-end gap-3">
      <button type="button" onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">Cancel</button>
      <button disabled={busy} className={PRIMARY}>{label}</button>
    </div>
  );
}
