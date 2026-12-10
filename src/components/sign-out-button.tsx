"use client";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "@/i18n/navigation";

export function SignOutButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="hidden rounded-md px-3 py-2 text-ink-soft hover:bg-panel sm:block"
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}
