"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Copy, Eye, EyeOff, KeyRound, RefreshCw } from "lucide-react";
import Modal from "@/components/ui/Modal";
import PasswordRules, { isStrongPassword } from "@/components/PasswordRules";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  userId: string;
  userName?: string;
  userPhone?: string;
}

// Random password that always satisfies the rules (upper, lower, number, special, 10 chars)
function generatePassword() {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnpqrstuvwxyz";
  const digits = "23456789";
  const special = "@#$%&*!?";
  const all = upper + lower + digits + special;
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length];
  const chars = [pick(upper), pick(lower), pick(digits), pick(special)];
  while (chars.length < 10) chars.push(pick(all));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export default function ChangePasswordModal({ isOpen, onClose, userId, userName, userPhone }: Props) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) { setPassword(""); setConfirm(""); setShow(true); }
  }, [isOpen]);

  const strong = isStrongPassword(password);
  const matches = password === confirm;
  const canSave = strong && matches && !saving;

  const handleGenerate = () => {
    const p = generatePassword();
    setPassword(p);
    setConfirm(p);
    setShow(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    const toastId = toast.loading("Changing password...");
    try {
      const res = await fetch(`/api/admin/users/${userId}/password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || "Failed to change password");
      toast.success("Password changed. The user has been signed out.", { id: toastId });
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to change password", { id: toastId });
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-gray-300 px-4 py-2 pr-10 text-black outline-none focus:border-[#0F9D8F] focus:ring-2 focus:ring-[#0F9D8F]";

  return (
    <Modal isOpen={isOpen} onClose={onClose}>
      <form onSubmit={handleSave} className="text-left whitespace-normal">
        <h3 className="mb-1 flex items-center gap-2 text-lg font-semibold text-gray-900">
          <KeyRound size={20} className="text-[#156A98]" /> Change Password
        </h3>
        {(userName || userPhone) && (
          <p className="mb-4 text-sm text-gray-500">
            {userName}{userPhone && <> · {userPhone}</>}
          </p>
        )}

        <div className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
          The user will be signed out immediately on every device and can sign in only with this new password.
        </div>

        <label className="mb-1 block text-sm font-medium text-gray-700">New password</label>
        <div className="relative">
          <input
            type={show ? "text" : "password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
            autoComplete="new-password"
            autoFocus
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-500 hover:text-gray-800"
            aria-label={show ? "Hide password" : "Show password"}
          >
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <PasswordRules password={password} />

        <label className="mb-1 mt-4 block text-sm font-medium text-gray-700">Confirm password</label>
        <input
          type={show ? "text" : "password"}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          className={inputClass}
          autoComplete="new-password"
        />
        {confirm && (
          <p className={`mt-1 text-xs ${matches ? "text-green-600" : "text-red-600"}`}>
            {matches ? "Passwords match" : "Passwords do not match"}
          </p>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleGenerate}
            className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw size={14} /> Generate strong password
          </button>
          {password && (
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(password); toast.success("Password copied"); }}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
            >
              <Copy size={14} /> Copy
            </button>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200">
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSave}
            className="rounded-lg bg-gradient-to-r from-[#156A98] to-[#0F9D8F] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Saving..." : "Change Password"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
