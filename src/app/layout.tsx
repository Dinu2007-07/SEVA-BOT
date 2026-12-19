import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/lib/i18n";
import { StoreProvider } from "@/lib/store";
import "./globals.css";

export const metadata: Metadata = {
  title: "Seva Bot — GreenTech Innovations",
  description:
    "Mobile-first PWA connecting Farmers, Government, Transporters, Marketers, and Admin across Tamil, English, and Hindi.",
  applicationName: "Seva Bot",
};

export const viewport: Viewport = {
  themeColor: "#06140F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col overflow-x-hidden bg-[#F4F8F5] text-[#0F1F18]">
        <I18nProvider>
          <StoreProvider>{children}</StoreProvider>
        </I18nProvider>
        <script
          dangerouslySetInnerHTML={{
            __html: `if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('/sw.js')})}`,
          }}
        />
      </body>
    </html>
  );
}