import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  metadataBase: new URL("https://2introvert.vercel.app"),
  title: "2introvert — Anonymous Random Chat | Talk to a Stranger, No Signup",
  description: "2introvert is a free anonymous random chat. Talk to one random stranger from Bangladesh or worldwide. Text only, no signup, no login, no profiles.",
  keywords: ["2introvert", "anonymous chat", "random chat", "stranger chat", "Bangladesh chat", "chat with strangers", "no signup chat"],
  openGraph: { title: "2introvert — Talk to one random stranger", description: "Text only. No signup. Anonymous random chat from Bangladesh and worldwide.", url: "https://2introvert.vercel.app", siteName: "2introvert", type: "website" },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-zinc-100 text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-50">{children}</body>
    </html>
  );
}
