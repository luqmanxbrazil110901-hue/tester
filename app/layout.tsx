import type { Metadata } from "next";
import { cookies } from "next/headers";
import { IBM_Plex_Sans, Noto_Sans_SC, Space_Grotesk } from "next/font/google";

import { LOCALE_COOKIE_NAME, normalizeLocale } from "@/lib/i18n";

import "./globals.css";

const bodyFont = IBM_Plex_Sans({
  variable: "--font-body",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
});

const displayFont = Space_Grotesk({
  variable: "--font-display",
  subsets: ["latin", "vietnamese"],
  weight: ["500", "600", "700"],
});

const chineseFont = Noto_Sans_SC({
  variable: "--font-zh",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Wallet Matcher Analytics",
  description:
    "Operational analytics dashboard for the wallet window source and GPU matcher services.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = normalizeLocale((await cookies()).get(LOCALE_COOKIE_NAME)?.value);

  return (
    <html lang={locale}>
      <body
        className={`${bodyFont.variable} ${displayFont.variable} ${chineseFont.variable}`}
      >
        {children}
      </body>
    </html>
  );
}
