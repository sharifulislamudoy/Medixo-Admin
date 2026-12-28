"use client";
// Phone number field: "+880" is always there and exactly 10 more digits go in.
// The form gets the whole number (+8801712345678), or "" when nothing is typed.
// The same file is in the admin, customer and delivery apps.
import { useEffect, useRef, useState } from "react";

const CODE = "+880";
const digitsOf = (v: string) => v.replace(/[০-৯]/g, (c) => String(c.charCodeAt(0) - 0x09e6)).replace(/\D/g, "");

/** What was typed, pasted or filled in by the browser → the digits after +880 (01712…, 8801712… and +8801712… work too) */
function typed(v: string) {
  let d = digitsOf(v);
  if (d.startsWith("00880")) d = d.slice(5);
  else if (d.startsWith("880") && (v.trim().startsWith("+") || d.length > 10)) d = d.slice(3);
  return d.replace(/^0+/, "").slice(0, 10);
}

/** Sign-in: a number that fits becomes +880…; anything else stays as typed, for old accounts saved with such a number */
function forSignIn(v: string) {
  const n = digitsOf(v);
  const d = typed(v);
  return isFullPhone(CODE + d) && [d, `0${d}`, `880${d}`, `8800${d}`, `00880${d}`].includes(n) ? CODE + d : n.slice(0, 20);
}

/** A saved number → what the field shows. One that does not fit is shown whole, so it is corrected and not cut. */
function shown(full: string) {
  if (full.startsWith(CODE)) return full.slice(CODE.length);
  const d = typed(full);
  return isFullPhone(CODE + d) && digitsOf(full).length <= 15 && [d, `0${d}`, `880${d}`, `00880${d}`].includes(digitsOf(full)) ? d : full;
}

export const isFullPhone = (v: string) => /^\+880[1-9]\d{9}$/.test(v);

type Props = {
  name?: string;
  id?: string;
  /** the sign-in page: do not lock out an old account whose saved number does not have 10 digits */
  signIn?: boolean;
  /** controlled: the whole number */
  value?: string;
  defaultValue?: string;
  onChange?: (full: string) => void;
  required?: boolean;
  disabled?: boolean;
  autoComplete?: string;
  /** look of the field (border, padding, text) */
  className?: string;
};

export default function PhoneInput({ name, id, signIn, value, defaultValue = "", onChange, required, disabled, autoComplete = "tel-national", className = "" }: Props) {
  const [own, setOwn] = useState(defaultValue);
  const box = useRef<HTMLInputElement>(null);
  const full = value ?? own;
  const digits = shown(full);

  const change = (v: string) => {
    const d = typed(v);
    const next = signIn ? forSignIn(v) : d ? CODE + d : "";
    setOwn(next);
    onChange?.(next);
  };
  // the browser may fill in a saved number before the page is ready
  useEffect(() => {
    if (box.current?.value && !full) change(box.current.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <span className="relative block">
      <input
        ref={box}
        id={id}
        type="tel"
        inputMode="numeric"
        autoComplete={autoComplete}
        value={digits}
        onChange={(e) => change(e.target.value)}
        pattern={signIn ? undefined : "[1-9][0-9]{9}"}
        title={signIn ? undefined : "Exactly 10 digits after +880, e.g. 1712345678"}
        placeholder="1712345678"
        required={required}
        disabled={disabled}
        className={className}
        style={{ paddingLeft: "3.75rem" }}
      />
      {/* after the input, so it stands on top of it and takes the same text size */}
      <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-base font-medium text-gray-500">
        {CODE}
      </span>
      {name && <input type="hidden" name={name} value={full} disabled={disabled} />}
    </span>
  );
}
