import { FileQuestion } from "lucide-react";
import Link from "next/link";
import { buttonClasses } from "@/src/components/ui/Button";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <div className="mb-2 flex size-16 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <FileQuestion className="size-8" aria-hidden />
      </div>
      <p className="font-display text-6xl font-bold text-primary">404</p>
      <h1 className="font-display text-xl font-semibold">Page not found</h1>
      <p className="text-muted">The page you are looking for does not exist.</p>
      <Link href="/dashboard" className={buttonClasses("primary", "md", "mt-2")}>
        Go to dashboard
      </Link>
    </div>
  );
}
