"use client";
import * as React from "react";
import { toast } from "sonner";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Simple invite: shares a link straight to the sign-up page (share sheet on phones, copies elsewhere). */
export function InviteFriends() {
  async function invite() {
    const url = `${window.location.origin}/login?mode=signup`;
    const text = "I'm tracking my spending with Budget — it's free. Sign up here:";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Budget", text, url });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      toast.success("Sign-up link copied");
    } catch {
      toast.error("Couldn't copy the link");
    }
  }
  return (
    <Button variant="outline" onClick={invite}>
      <Share2 /> Invite friends
    </Button>
  );
}
