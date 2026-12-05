"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";

export function NoteForm() {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    start(async () => {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ body }),
      });
      if (!res.ok) {
        setError(((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't save");
        return;
      }
      setBody("");
      setError("");
      toast.success("Note added");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-2">
      <Field data-invalid={Boolean(error) || undefined}>
        <FieldLabel htmlFor="note">New note</FieldLabel>
        <Textarea
          id="note"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={500}
          rows={2}
          className="text-base sm:text-sm"
          aria-invalid={Boolean(error) || undefined}
        />
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <Button type="submit" disabled={pending} className="justify-self-end">
        {pending ? "Saving…" : "Add note"}
      </Button>
    </form>
  );
}
