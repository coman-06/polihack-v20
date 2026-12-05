import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ThemeProvider } from "next-themes";
import "@copilotkit/react-core/v2/styles.css";
import "./globals.css";
import { Providers } from "./providers";
import { SiteHeader } from "@/components/site-header";
import { currentUser } from "@/lib/session";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Vercel sets the production host (no protocol) at build time; social previews need absolute image URLs.
const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  // Child pages set a bare title ("Account") and get "Account · Workshop desk".
  title: { default: "Workshop desk", template: "%s · Workshop desk" },
  description: "An agent-native service desk for auto repair workshops",
  openGraph: {
    type: "website",
    siteName: "Workshop desk",
    locale: "en_GB",
    title: "Workshop desk",
    description: "The front desk is an agent. People approve every change.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Workshop desk",
    description: "The front desk is an agent. People approve every change.",
  },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // The chat tools depend on who is signed in. Sign-in and sign-out reload the page, so this is always current.
  const user = await currentUser();
  return (
    <html
      lang="en"
      // next-themes sets the theme class on <html> before React hydrates.
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* Light by default, whatever the OS says; a visitor's choice persists in localStorage. */}
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <Providers role={user?.role ?? null}>
            <SiteHeader />
            {children}
          </Providers>
        </ThemeProvider>
      </body>
    </html>
  );
}
