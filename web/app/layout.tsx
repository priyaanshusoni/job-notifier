import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Providers from "@/app/_components/Providers";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "JobNotifier — AI Job Alerts",
  description: "AI-scored job alerts delivered straight to your Telegram.",
};

const themeInitScript = `
  try {
    document.documentElement.dataset.theme =
      localStorage.getItem('theme') === 'light' ? 'light' : 'dark';
  } catch {}
`;

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      className={`${inter.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col bg-app-bg text-app-text">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
