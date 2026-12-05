// Whose data a page or route shows. loompa is a single-team demo: there are no accounts, and
// everything belongs to one shared owner. (The team link, GATE=key, decides who can open the app at
// all: see src/proxy.ts.) Rows are still stored per owner, so per-person data could come back later.
export const OWNER = "local";

/** The owner of everything: always the one shared owner. */
export async function ownerEmail(): Promise<string> {
  return OWNER;
}
