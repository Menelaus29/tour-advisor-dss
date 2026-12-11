import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/lora";
import { PreferencesProvider } from "./preferences";
import { SiteHeader } from "./site-header";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tour Advisor | Find a trip that fits",
  description:
    "Compare tours based on your destinations, budget, dates, and priorities.",
};

const preferencesScript = `(function(){try{var l=localStorage.getItem('tour-advisor-language');var t=localStorage.getItem('tour-advisor-theme');document.documentElement.lang=l==='vi'?'vi':'en';document.documentElement.dataset.theme=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'}catch(e){document.documentElement.dataset.theme=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}})()`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: preferencesScript }} />
      </head>
      <body>
        <PreferencesProvider>
          <SiteHeader />
          {children}
        </PreferencesProvider>
      </body>
    </html>
  );
}
