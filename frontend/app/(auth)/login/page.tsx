import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/src/components/layout/Logo";
import { GuestGuard } from "@/src/components/layout/GuestGuard";
import { Skeleton } from "@/src/components/ui/Skeleton";
import { LoginForm } from "@/src/features/auth/components/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="w-full max-w-md">
      <div className="mb-8 flex justify-center lg:hidden">
        <Logo className="text-text" textClassName="text-2xl" />
      </div>

      <div className="rounded-2xl border border-border bg-bg p-6 shadow-xl shadow-[#0f2747]/5 sm:p-8">
        <h2 className="font-display text-2xl font-bold">Welcome back</h2>
        <p className="mt-1 mb-7 text-sm text-muted">Sign in to manage your invoices and customers.</p>
        {/* GuestGuard + LoginForm read ?next= (useSearchParams), so they need a Suspense boundary */}
        <Suspense fallback={<Skeleton className="h-56" />}>
          <GuestGuard>
            <LoginForm />
          </GuestGuard>
        </Suspense>
      </div>
    </div>
  );
}
