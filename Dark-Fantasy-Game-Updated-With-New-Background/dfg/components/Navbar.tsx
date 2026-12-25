import Link from "next/link";

export default function Navbar() {
  return (
    <header className="relative z-10 border-b-2 border-[#2d2449] bg-[#0a0814]/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-center sm:justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          <img
            src="/logo.png"
            alt="Life of Knight Logo"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-sm object-cover border-2 border-violet-300 shadow-[0_0_12px_rgba(139,92,246,0.55)]"
          />
          <span className="font-voxel text-sm sm:text-base tracking-wide text-violet-100 group-hover:text-amber-300 transition-colors">
            LIFE OF KNIGHT
          </span>
        </Link>
      </div>
    </header>
  );
}
