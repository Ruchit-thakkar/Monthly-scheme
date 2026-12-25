import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/toast-provider";
import { PwaRegister } from "@/components/pwa-register";
import { createClient } from "@/lib/supabase/server";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: "Monthly Scheme — Shree Patan Wada Gol Bhavsar Samaj",
  description:
    "Manage monthly member contributions, payment status, and expenses transparently for Shree Patan Wada Gol Bhavsar Samaj, Ahmedabad.",
  applicationName: "Monthly Scheme",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Monthly Scheme",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#059669" },
    { media: "(prefers-color-scheme: dark)", color: "#020617" },
  ],
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('monthly-scheme-theme');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (saved === 'light') {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialTheme: "light" | "dark" = "light";

  try {
    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    if (claimsData?.claims?.sub) {
      const { data: settings } = await supabase
        .from("app_settings")
        .select("theme_mode")
        .eq("singleton_key", true)
        .maybeSingle();

      if (settings?.theme_mode === "dark" || settings?.theme_mode === "light") {
        initialTheme = settings.theme_mode;
      }
    }
  } catch {
    // Fall back to default light theme if env/session is unavailable.
  }

  return (
    <html
      lang="en"
      className={
        initialTheme === "dark"
          ? `${plusJakartaSans.variable} dark`
          : plusJakartaSans.variable
      }
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased transition-colors duration-200 dark:bg-slate-950 dark:text-slate-100">
        <PwaRegister />
        <ThemeProvider initialTheme={initialTheme}>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
