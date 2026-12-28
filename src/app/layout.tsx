import type { Metadata, Viewport } from "next";
import { Anek_Latin, Anybody } from "next/font/google";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MotionRoot } from "@/components/layout/MotionRoot";
import { PageTransition } from "@/components/layout/PageTransition";
import { StageCanvas } from "@/components/layout/StageCanvas";
import { site } from "@/content/site";
import "./globals.css";

const anybody = Anybody({
  variable: "--font-anybody",
  subsets: ["latin"],
  axes: ["wdth"],
});

const anek = Anek_Latin({ variable: "--font-anek", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} | ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: {
    type: "website",
    siteName: site.name,
    title: `${site.name} | ${site.tagline}`,
    description: site.description,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { themeColor: "#d3ddd8" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-IN" className={`${anybody.variable} ${anek.variable} antialiased`}>
      <body>
        <a
          href="#main"
          className="fixed top-3 left-3 z-[60] -translate-y-24 rounded-full bg-ink px-5 py-3 text-frost focus:translate-y-0"
        >
          Skip to content
        </a>
        <MotionRoot />
        <PageTransition>
          <Header />
          <StageCanvas />
          <main id="main">{children}</main>
          <Footer />
        </PageTransition>
      </body>
    </html>
  );
}
