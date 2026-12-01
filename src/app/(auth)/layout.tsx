import Link from "next/link";
import { HeartPulse } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-teal-50 via-white to-cyan-50 p-4">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2">
          <span className="flex size-10 items-center justify-center rounded-lg bg-primary">
            <HeartPulse className="size-6 text-white" />
          </span>
          <span>
            <span className="block font-bold tracking-wide">REVA CLINIC</span>
            <span className="block text-xs text-muted-foreground">Smart Clinic Management System</span>
          </span>
        </Link>
        {children}
      </div>
    </div>
  );
}
