"use client";

import { AlertTriangle, RotateCw } from "lucide-react";
import Link from "next/link";
import { Button, buttonClasses } from "@/src/components/ui/Button";

/** Catches unexpected render errors in any route and offers a retry. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <AlertTriangle className="size-7" aria-hidden />
      </div>
      <h1 className="font-display text-xl font-semibold">Something went wrong</h1>
      <p className="max-w-md text-sm text-muted">{error.message || "An unexpected error occurred."}</p>
      <div className="mt-3 flex gap-2">
        <Button onClick={reset} leftIcon={<RotateCw className="size-4" aria-hidden />}>
          Try again
        </Button>
        <Link href="/dashboard" className={buttonClasses("outline")}>
          Go to dashboard
        </Link>
      </div>
    </div>
  );
}
