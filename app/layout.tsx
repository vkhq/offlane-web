import type { Metadata } from "next";
import "@fontsource-variable/noto-sans";
import "@fontsource-variable/inter";
import "./globals.css";

// What a page says of itself when it says nothing more. The docs give their
// pages titles of their own, from a template in app/docs/layout.tsx.
export const metadata: Metadata = {
  title: "Offlane",
  description:
    "Everyday tools for video, audio, images, PDFs and text, in one app that works on your Mac.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The docs' theme switch sets the page's class and colour scheme before
    // React starts, so the docs' pages differ from the server's copy here on
    // purpose; React is told to expect it, on this element only.
    <html
      lang="en"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
