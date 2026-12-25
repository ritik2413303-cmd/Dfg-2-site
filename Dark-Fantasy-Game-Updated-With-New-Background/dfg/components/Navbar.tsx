import Link from "next/link";

export default function Navbar() {
  return (
    <header className="relative z-10 border-b-2 border-[#2d2449] bg-[#0a0814]/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group">
          <img
            src="/logo.png"
            alt="Life of Knight Logo"
            className="w-8 h-8 rounded-sm object-cover border-2 border-violet-300 shadow-[0_0_10px_rgba(139,92,246,0.5)]"
          />
          <span className="font-voxel text-xs sm:text-sm text-violet-100 group-hover:text-amber-300 transition-colors">
            LIFE OF KNIGHT
          </span>
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3 text-xs font-voxel">
          <Link
            href="/buy"
            className="px-3 py-1.5 border border-[#453870] bg-[#161229] hover:border-amber-400 text-amber-300 transition-colors"
          >
            BUY ₹299
          </Link>
        </nav>
      </div>
    </header>
  );
}
