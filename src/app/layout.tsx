import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BuildReal 3D — 2D Floor Plan to Realistic 3D House Rendering",
  description:
    "Professional architectural visualization studio that transforms 2D civil floor plans into realistic, fully furnished, multi-floor 3D residential models.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="antialiased bg-zinc-950 text-zinc-100" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
