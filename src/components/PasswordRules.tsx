"use client";

// Same rules as the backend (backend/src/lib/password.ts). Keep both in sync.
export const PASSWORD_RULES: { id: string; label: string; test: (p: string) => boolean }[] = [
  { id: "length", label: "At least 8 characters", test: (p) => p.length >= 8 },
  { id: "upper", label: "One uppercase letter (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { id: "number", label: "One number (0-9)", test: (p) => /\d/.test(p) },
  { id: "special", label: "One special character (!@#$...)", test: (p) => /[^A-Za-z0-9\s]/.test(p) },
];

export function isStrongPassword(password: string) {
  return password.length <= 72 && !/\s/.test(password) && PASSWORD_RULES.every((r) => r.test(password));
}

/** Checklist under a password field: each rule turns green when it is met. */
export default function PasswordRules({ password }: { password: string }) {
  const hasSpace = /\s/.test(password);
  return (
    <ul className="mt-2 space-y-1 text-xs" aria-live="polite">
      {PASSWORD_RULES.map((rule) => {
        const ok = rule.test(password);
        return (
          <li key={rule.id} className={`flex items-center gap-2 ${ok ? "text-green-600" : "text-gray-500"}`}>
            <span
              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                ok ? "bg-green-600 text-white" : "border border-gray-300 text-transparent"
              }`}
              aria-hidden
            >
              ✓
            </span>
            {rule.label}
          </li>
        );
      })}
      {hasSpace && <li className="text-red-600">Spaces are not allowed</li>}
    </ul>
  );
}
