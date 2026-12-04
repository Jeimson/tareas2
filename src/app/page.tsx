import { cookies } from "next/headers";
import AppShell from "@/components/AppShell";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const initialUser = verifySessionToken(token);

  return (
    <div className="relative min-h-screen bg-surface text-on-surface">
      {/* Adaptive M3 ambient tonal backdrop */}
      <div
        aria-hidden="true"
        className="m3-ambient-backdrop pointer-events-none fixed inset-x-0 top-0 z-0 h-[440px]"
      />

      <AppShell initialUser={initialUser} />
    </div>
  );
}
