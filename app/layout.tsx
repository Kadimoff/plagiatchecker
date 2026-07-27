import type { Metadata } from "next";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import "./globals.css";
import { AppNav } from "@/components/AppNav";
import { Footer } from "@/components/Footer";
import { ParticleBackground } from "@/components/ParticleBackground";
import { BackgroundFX } from "@/components/BackgroundFX";
import { ToastProvider } from "@/components/Toast";

const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-display",
  display: "swap"
});

const body = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
  display: "swap"
});

export const metadata: Metadata = {
  title: "Text Plagiarism Detection System",
  description:
    "University-ready plagiarism detection with TF-IDF, n-grams, cosine similarity, SBERT, and FAISS."
};

const themeScript = `
  (function () {
    var theme = "dark";
    try {
      var savedTheme = localStorage.getItem("plagiarism-theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        theme = savedTheme;
      } else if (window.matchMedia("(prefers-color-scheme: light)").matches) {
        theme = "light";
      }
    } catch (_) {}
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
    document.documentElement.classList.add("js");
  })();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: themeScript
          }}
        />
      </head>
      <body className="font-body bg-bg text-fg">
        <ToastProvider>
          <ParticleBackground />
          <BackgroundFX />
          <AppNav />
          <main className="mx-auto w-full max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
            {children}
          </main>
          <Footer />
        </ToastProvider>
      </body>
    </html>
  );
}
