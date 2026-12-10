import type { Metadata } from "next";
import { Geist, Geist_Mono, Noto_Sans_Khmer } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { GlobalLoadingBar } from "@/components/GlobalLoadingBar";
import { PreferencesProvider } from "@/components/PreferencesProvider";
import { SettingsProvider } from "@/components/SettingsProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ToastProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const notoSansKhmer = Noto_Sans_Khmer({
  variable: "--font-noto-khmer",
  subsets: ["khmer"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "POS System Management",
  description: "Point of Sale & Retail Back-Office Management",
  icons: {
    icon: "/logo/edc.svg",
    shortcut: "/logo/edc.svg",
    apple: "/logo/edc.svg",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${notoSansKhmer.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider>
          <GlobalLoadingBar />
          <PreferencesProvider>
            <ToastProvider>
              <AuthProvider>
                <SettingsProvider>{children}</SettingsProvider>
              </AuthProvider>
            </ToastProvider>
          </PreferencesProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
