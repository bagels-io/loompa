// Data sources: the systems this app may read, named in its request under "## Data sources". The host reads
// them for the app (source?url=..., relative, so the same code works wherever the widget is served) and
// refuses any other address. What comes back is the source as it is: JSON, HTML or text.

/** Thrown when a source can't be read: the app then lets the person type or paste the values instead. */
export class SourceError extends Error {}

async function get(address: string): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(`source?url=${encodeURIComponent(address)}`);
  } catch {
    throw new SourceError("The source could not be reached");
  }
  if (!r.ok) {
    const body = await r.json().catch(() => null);
    throw new SourceError((body && typeof body.error === "string" && body.error) || `The source answered ${r.status}`);
  }
  return r;
}

/** A source's text (a page's HTML, a script, plain text). */
export async function readSource(address: string): Promise<string> {
  return (await get(address)).text();
}

/** A source that answers JSON. */
export async function readSourceJson<T = unknown>(address: string): Promise<T> {
  const text = await readSource(address);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SourceError("The source did not answer JSON");
  }
}

/** A source page as a document, to read values from by label, table or element (never shown as HTML). */
export async function readSourcePage(address: string): Promise<Document> {
  return new DOMParser().parseFromString(await readSource(address), "text/html");
}
