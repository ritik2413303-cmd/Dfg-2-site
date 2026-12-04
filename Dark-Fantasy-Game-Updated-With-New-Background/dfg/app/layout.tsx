import "./globals.css";
import Scene from "@/components/Scene";
import Navbar from "@/components/Navbar";

export const metadata = {
  title: "DARK FANTASY GAME — FULL VERSION PURCHASE",
  description: "Unlock the full voxel dark-fantasy adventure for ₹299."
};

export const viewport = {
  width: "device-width",
  initialScale: 1
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="flex flex-col min-h-screen">
        <Scene />
        <Navbar />
        <div className="flex-1 flex flex-col">{children}</div>
      </body>
    </html>
  );
}
