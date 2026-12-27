/** Toast text after publishing. phones = phones reached; null = customers were told before (sent only once). */
export function sentText(done: string, phones: number | null | undefined) {
  if (phones === null || phones === undefined) return done;
  return `${done}. Customers notified${phones ? ` (${phones} ${phones === 1 ? "phone" : "phones"})` : ""}`;
}
