import { Eye } from "lucide-react";
import { headers } from "next/headers";
import { VIEW_ONLY_HEADER } from "@/server/team-key";

/** Says so when the visitor can look but not change anything (no team link: see src/proxy.ts). */
export async function ViewOnlyNote() {
  if ((await headers()).get(VIEW_ONLY_HEADER) !== "1") return null;
  return (
    <p
      role="note"
      className="mx-auto mt-3 flex w-fit max-w-[calc(100%-2.5rem)] items-center gap-2 rounded-full border bg-card/80 px-4 py-1.5 text-sm text-muted-foreground shadow-sm"
    >
      <Eye aria-hidden className="size-4 shrink-0" />
      View only. To make changes, open the link your team shared.
    </p>
  );
}
