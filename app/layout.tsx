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
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
