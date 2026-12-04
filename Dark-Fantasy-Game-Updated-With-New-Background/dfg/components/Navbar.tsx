import Link from "next/link";

export default function Navbar() {
  return (
    <header className="relative z-10 border-b-2 border-[#2d2449] bg-[#0a0814]/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2.5 group">
          <span className="inline-block w-6 h-6 bg-gradient-to-br from-violet-500 to-indigo-900 border-2 border-violet-300 shadow-[inset_2px_2px_0_rgba(255,255,255,0.4)]" />
          <span className="font-voxel text-xs sm:text-sm text-violet-100 group-hover:text-amber-300 transition-colors">
            DARK FANTASY GAME
          </span>
        </Link>
        <nav className="flex items-center gap-2 sm:gap-3 text-xs font-voxel">
          <Link href="/buy" className="px-3 py-1.5 border border-[#453870] bg-[#161229] hover:border-amber-400 text-amber-300 transition-colors">
            BUY ₹299
          </Link>
          <Link href="/portal" className="px-3 py-1.5 border border-[#453870] bg-[#161229] hover:border-violet-400 text-violet-200 transition-colors">
            MY ORDER
          </Link>
        </nav>
      </div>
    </header>
  );
}
