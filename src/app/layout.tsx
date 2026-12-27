import type { Metadata } from "next";
import "./globals.css";
import { Footer } from "@/components/Footer";
import { LocationSessionGate } from "@/components/LocationSessionGate";
import { Navbar } from "@/components/Navbar";
import { NavigationProgress } from "@/components/NavigationProgress";
import { ThemeProvider } from "@/components/ThemeProvider";
import { VisitTracker } from "@/components/VisitTracker";
import { getCurrentAdmin, getCurrentUser } from "@/lib/auth";
import { APP_NAME, APP_TAGLINE, SITE_DOMAIN } from "@/lib/constants";

export const metadata: Metadata = {
  metadataBase: new URL(`https://${SITE_DOMAIN}`),
  title: {
    default: `${APP_NAME} — ${APP_TAGLINE}`,
    template: `%s | ${APP_NAME}`,
  },
  description:
    "Discover curated freelance, remote, and full-time career opportunities across vetted global companies.",
};

const THEME_INIT_SCRIPT = `
try {
  if (localStorage.getItem('insiders247_theme') === 'dark') {
    document.documentElement.classList.add('dark');
  }
} catch (e) {}
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [currentUser, currentAdmin] = await Promise.all([
    getCurrentUser(),
    getCurrentAdmin(),
  ]);

  return (
    <html lang="en" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col bg-[#f8fafc] text-[#0f172a]">
        <ThemeProvider>
          <NavigationProgress />
          <VisitTracker />
          <LocationSessionGate isSignedIn={Boolean(currentUser)} />
          <Navbar
            key={`${currentUser?.id ?? "guest"}-${currentAdmin?.id ?? "no-admin"}`}
            initialUser={currentUser}
            initialAdmin={currentAdmin}
          />
          <main className="flex-1 animate-page-enter">{children}</main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
