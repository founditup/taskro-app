import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Taskro Control", description: "Taskro marketplace operations console" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
