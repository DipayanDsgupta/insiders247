import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserAuthClient } from "@/components/UserAuthClient";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign In with PIN",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }
  return <UserAuthClient initialMode="login" />;
}
