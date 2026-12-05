"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Makes a device token and opens the Mac app with it (loompa://pair). The token is also shown,
 * once, as "your code", for pasting into the app's Connect to Loompa… dialog. */
export function ConnectMac() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  async function copy() {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the code and copy it instead.");
    }
  }

  function connect() {
    start(async () => {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Computer" }),
      });
      const data = (await res.json().catch(() => null)) as { token?: string; pair_url?: string; error?: string } | null;
      if (!res.ok || !data?.token || !data.pair_url) {
        toast.error(data?.error ?? "Couldn't make a code. Try again.");
        return;
      }
      setToken(data.token);
      router.refresh();
      window.location.href = data.pair_url;
    });
  }

  return (
    <div className="grid gap-2">
      <Button onClick={connect} disabled={pending} className="justify-self-start">
        {pending ? "Connecting…" : "Connect a computer"}
      </Button>
      {token && (
        <div className="grid gap-2 text-sm">
          <p className="text-muted-foreground">
            The Loompa app should open and connect by itself. If it doesn&apos;t, copy this code and paste it into the
            app (menu bar → Connect to Loompa…). It is shown only once.
          </p>
          <div className="flex gap-2">
            <Input
              readOnly
              value={token}
              aria-label="Your code"
              className="font-mono"
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button onClick={copy} variant="secondary" className="shrink-0">
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function DisconnectMac({ id }: { id: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await fetch(`/api/devices/${id}`, { method: "DELETE" });
          if (!res.ok) toast.error("Couldn't disconnect");
          router.refresh();
        })
      }
    >
      Disconnect
    </Button>
  );
}

/** A computer's name: click it to edit, Enter (or clicking away) saves, Escape cancels. */
export function DeviceNameEditor({ id, name }: { id: number; name: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [pending, start] = useTransition();

  const save = () => {
    const next = value.trim();
    setEditing(false);
    if (!next || next === name) {
      setValue(name);
      return;
    }
    start(async () => {
      const res = await fetch(`/api/devices/${id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: next }),
      });
      if (!res.ok) {
        toast.error("Couldn't rename it");
        setValue(name);
      }
      router.refresh();
    });
  };

  if (editing)
    return (
      <Input
        autoFocus
        value={value}
        maxLength={60}
        aria-label="Computer name"
        className="h-7 w-full min-w-44 px-1.5 font-medium"
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            setValue(name);
            setEditing(false);
          }
        }}
      />
    );
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      disabled={pending}
      title="Click to rename"
      aria-label={`Rename ${value || name}`}
      className="-mx-1 max-w-full cursor-text truncate rounded px-1 text-left font-medium hover:bg-muted"
    >
      {value || name}
    </button>
  );
}
