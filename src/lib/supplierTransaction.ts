// Retain the same reference after a lost response so a retry cannot book a second entry.
export async function supplierTransaction(
  path: string,
  fields: Record<string, string | number>,
) {
  const storageKey = "medixo:transaction:" + JSON.stringify([path, fields]);
  const requestId = sessionStorage.getItem(storageKey) || crypto.randomUUID();
  sessionStorage.setItem(storageKey, requestId);
  const res = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...fields, requestId }),
  });
  if (!res.ok)
    throw new Error(
      (await res.json()).message || "Could not save transaction.",
    );
  sessionStorage.removeItem(storageKey);
}
