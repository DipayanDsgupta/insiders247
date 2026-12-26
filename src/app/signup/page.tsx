import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { UserAuthClient } from "@/components/UserAuthClient";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create Free Account",
};

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/dashboard");
  }
  return <UserAuthClient initialMode="signup" />;
}
