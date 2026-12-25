import "./globals.css";
import Scene from "@/components/Scene";
import Navbar from "@/components/Navbar";
import { Cinzel } from "next/font/google";

const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-cinzel",
});

export const metadata = {
  title: "LIFE OF KNIGHT — FULL VERSION PURCHASE",
  description: "Unlock the full dark-fantasy adventure for ₹299.",
  icons: {
    icon: "/logo.jpg",
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cinzel.variable}>
      <body className={`${cinzel.className} flex flex-col min-h-screen`}>
        <Scene />
        <Navbar />
        <div className="flex-1 flex flex-col">{children}</div>
      </body>
    </html>
  );
}
