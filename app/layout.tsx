import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Providers } from "@/app/providers";
import { AuthNav } from "@/components/auth/AuthNav";

export const metadata: Metadata = {
  title: "MSPEAK - English Pronunciation Coach",
  description: "Manage British English vocabulary folders and score pronunciation with Azure Speech."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <div className="shell">
            <header className="topbar">
              <div>
                <p className="eyebrow">English Pronunciation Coach</p>
                <h1>MSPEAK</h1>
              </div>
              <nav className="nav">
                <AuthNav />
              </nav>
            </header>
            <main>{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
