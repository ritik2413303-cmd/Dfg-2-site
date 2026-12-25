"use client";
import Link from "next/link";
import { useState } from "react";

export default function Navbar() {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <header className="relative z-10 border-b-2 border-[#2d2449] bg-[#0a0814]/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-center sm:justify-between">
        <Link href="/" className="flex items-center gap-3 group">
          {!imgFailed ? (
            <img
              src="/logo.jpg"
              alt="Life of Knight Logo"
              onError={() => setImgFailed(true)}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-sm object-cover border-2 border-violet-300 shadow-[0_0_12px_rgba(139,92,246,0.55)]"
            />
          ) : (
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-sm flex items-center justify-center border-2 border-amber-300 bg-[#1c1533] text-amber-300 font-voxel text-xs">
              LK
            </span>
          )}
          <span className="font-voxel text-sm sm:text-base tracking-wide text-violet-100 group-hover:text-amber-300 transition-colors">
            LIFE OF KNIGHT
          </span>
        </Link>
      </div>
    </header>
  );
}
