"use client";

import { Fragment, useEffect } from "react";
import { useAuth } from "@/contexts/auth-context";
import { usePathname, useRouter } from "next/navigation";
import { BrandedAuthLoading } from "./branded-auth-loading";
import { Button } from "@/components/ui/button";

interface ChinaGuardProps {
  children: React.ReactNode;
}

/** Pengaman workspace Jastip Cina: super admin (role admin) atau email
 *  yang terdaftar di tim Cina. Mirip AdminGuard, tapi untuk workspace tim. */
export function ChinaGuard({ children }: ChinaGuardProps) {
  const { user, loading, chinaAccess, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [user, loading, router, pathname]);

  if (loading) {
    return <BrandedAuthLoading message="Checking access..." />;
  }

  if (!user) {
    return <BrandedAuthLoading message="Redirecting to login..." />;
  }

  if (user.role !== "admin" && !chinaAccess) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <p className="text-lg font-semibold">Not on the Jastip China team yet</p>
        <p className="mt-2 text-sm text-muted-foreground">
          The account {user.email} has not been added to the China workspace. Ask Bayu (super admin) to add this email in Team settings.
        </p>
        <Button className="mt-6" onClick={() => void logout()}>
          Log out
        </Button>
      </div>
    );
  }

  return <Fragment key={user.id}>{children}</Fragment>;
}
