import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SettingsClient } from "@/components/SettingsClient";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return <SettingsClient />;
}
