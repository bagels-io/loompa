"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Makes a device token and opens the Mac app with it (loompa://pair). The token is also shown,
 * once, for pasting into the app's Connect to Server… dialog. */
export function ConnectMac() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [pending, start] = useTransition();

  function connect() {
    start(async () => {
      const res = await fetch("/api/devices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name: "Mac" }),
      });
      const data = (await res.json().catch(() => null)) as { token?: string; pair_url?: string; error?: string } | null;
      if (!res.ok || !data?.token || !data.pair_url) {
        toast.error(data?.error ?? "Couldn't make a token");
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
        {pending ? "Connecting…" : "Connect a Mac"}
      </Button>
      {token && (
        <div className="grid gap-1 text-sm">
          <p className="text-muted-foreground">
            The Loompa app should open and connect. If it doesn&apos;t, paste this token into its Connect to Server…
            dialog. It is shown only once.
          </p>
          <Input readOnly value={token} aria-label="Device token" onFocus={(e) => e.currentTarget.select()} />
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
