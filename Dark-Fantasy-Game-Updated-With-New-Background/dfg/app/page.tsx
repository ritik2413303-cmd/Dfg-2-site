import Link from "next/link";
import EnterButton from "@/components/EnterButton";

export default function Home() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="max-w-4xl w-full hero space-y-7">
        <div className="flex justify-center">
          <span className="voxel-badge text-amber-300 border-amber-500/60">
            ◈ VOXEL DARK FANTASY EDITION · ₹299 ONLY ◈
          </span>
        </div>

        <div className="space-y-3">
          <p className="font-voxel text-violet-300 tracking-[0.25em] text-xs sm:text-sm">
            DARK FANTASY GAME
          </p>
          <h1 className="font-display font-black text-3xl sm:text-5xl md:text-6xl leading-tight title-glow">
            FULL VERSION PURCHASE
          </h1>
        </div>

        <p className="max-w-2xl mx-auto text-silver text-lg sm:text-xl leading-relaxed">
          Step into a cursed block-forged realm of ancient dungeons, shadow bosses, and relic crafting.
          Unlock the complete game forever with a single one-time payment of{" "}
          <span className="font-voxel text-amber-300 text-base sm:text-lg">₹299</span>.
        </p>

        {/* Voxel Feature Blocks */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto text-left pt-2">
          <div className="voxel-card !p-4">
            <p className="font-voxel text-xs text-amber-300 mb-1">■ FULL CAMPAIGN</p>
            <p className="text-sm text-silver">All dark realms, voxel bosses, weapons &amp; secret dungeons unlocked.</p>
          </div>
          <div className="voxel-card !p-4">
            <p className="font-voxel text-xs text-violet-300 mb-1">■ NO ACCOUNT NEEDED</p>
            <p className="text-sm text-silver">Instant Order ID &amp; private access key generated right after payment.</p>
          </div>
          <div className="voxel-card !p-4">
            <p className="font-voxel text-xs text-emerald-300 mb-1">■ VERIFIED DELIVERY</p>
            <p className="text-sm text-silver">Direct admin verification &amp; unique 1-time game activation code.</p>
          </div>
        </div>

        <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-4">
          <EnterButton />
          <Link href="/portal" className="voxel-btn voxel-btn-ghost w-full sm:w-auto">
            <span>🔑</span>
            <span>ALREADY ORDERED? OPEN PORTAL</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
