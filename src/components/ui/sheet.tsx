"use client";
import * as React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

/** Bottom sheet on mobile, centred dialog on desktop. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-[fade-in_.2s_ease-out]" />
        <Dialog.Content
          className={cn(
            "fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-3xl border-t bg-background shadow-2xl outline-none",
            "data-[state=open]:animate-[sheet-up_.32s_cubic-bezier(.2,.9,.3,1)]",
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:data-[state=open]:animate-[pop-in_.22s_ease-out]",
            className,
          )}
        >
          <div className="sticky top-0 z-10 bg-background/90 px-5 pb-3 pt-3 backdrop-blur">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-muted sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <Dialog.Title className="text-lg font-semibold tracking-tight">{title}</Dialog.Title>
                {description ? <Dialog.Description className="text-sm text-muted-foreground">{description}</Dialog.Description> : <Dialog.Description className="sr-only">{title}</Dialog.Description>}
              </div>
              <Dialog.Close className="grid size-9 place-items-center rounded-full bg-muted text-muted-foreground hover:text-foreground" aria-label="Close">
                <X className="size-4" />
              </Dialog.Close>
            </div>
          </div>
          <div className="px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] sm:pb-5">{children}</div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
