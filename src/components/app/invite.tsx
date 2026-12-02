"use client";
import * as React from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Copy, Gift, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useIsDark } from "./bits";

const MESSAGE = "I've been tracking my spending with Budget — clean, free, and it works right from your iPhone Home Screen. Join me:";

/** Invite friends: native share sheet on phones, copy link anywhere, QR code for in person. */
export function InviteFriends({ name }: { name?: string | null }) {
  const [url, setUrl] = React.useState("");
  const [qr, setQr] = React.useState("");
  const dark = useIsDark();

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- origin is only known in the browser
    setUrl(`${window.location.origin}/?invite=1`);
  }, []);

  React.useEffect(() => {
    if (!url) return;
    QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: dark ? "#f4f4f6" : "#0d0d12", light: "#00000000" } })
      .then(setQr)
      .catch(() => setQr(""));
  }, [url, dark]);

  const text = name ? `${MESSAGE.replace("Join me:", `Join me — ${name}`)}\n${url}` : `${MESSAGE}\n${url}`;

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: "Budget", text: name ? MESSAGE.replace("Join me:", `Join me — ${name}`) : MESSAGE, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return; // user closed the share sheet
      }
    }
    await copy();
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Invite copied — paste it to your friends");
    } catch {
      toast.error("Couldn't copy. Long-press the link to copy it.");
    }
  }

  return (
    <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto]">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">Saving is easier with friends. Send them Budget — it&apos;s free, and everyone&apos;s data stays private to their own account.</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="brand" onClick={share} disabled={!url}><Share2 /> Invite friends</Button>
          <Button variant="outline" onClick={copy} disabled={!url}><Copy /> Copy link</Button>
        </div>
        <p className="truncate font-mono text-xs text-muted-foreground">{url}</p>
      </div>
      {qr && (
        <div className="mx-auto flex flex-col items-center gap-1.5">
          <div className="size-32 rounded-2xl border bg-card p-2.5 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} aria-label="QR code to open Budget" role="img" />
          <span className="flex items-center gap-1 text-[11px] text-muted-foreground"><Gift className="size-3" /> Scan to join</span>
        </div>
      )}
    </div>
  );
}
