import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/ProfileClient";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile Details",
};

export default async function ProfilePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return <ProfileClient initialUser={user} />;
}
