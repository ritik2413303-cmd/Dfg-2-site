import Link from "next/link";
import EnterButton from "@/components/EnterButton";

export default function HomePage() {
  return (
    <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 py-12 text-center">
      <div className="max-w-4xl w-full space-y-8">
        <div className="space-y-3">
          <p className="voxel-badge text-amber-300">
            FULL VERSION EDITION • ₹299 ONLY
          </p>
          <h1 className="font-display text-4xl sm:text-6xl font-black tracking-wider text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.95)]">
            LIFE OF KNIGHT
          </h1>
          <p className="text-base sm:text-lg text-slate-200 max-w-2xl mx-auto">
            Step into a dark fantasy realm of ancient dungeons, bosses, and relic crafting. Unlock the complete game with a one-time payment of ₹299.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
          <div className="voxel-card !p-4">
            <p className="font-voxel text-xs text-amber-300 mb-1">■ FULL CAMPAIGN</p>
            <p className="text-sm text-slate-200">
              All dark realms, bosses, weapons &amp; secret dungeons unlocked.
            </p>
          </div>
          <div className="voxel-card !p-4">
            <p className="font-voxel text-xs text-violet-300 mb-1">■ NO ACCOUNT NEEDED</p>
            <p className="text-sm text-slate-200">
              Instant Order ID &amp; private access key generated right after payment.
            </p>
          </div>
          <div className="voxel-card !p-4">
            <p className="font-voxel text-xs text-emerald-300 mb-1">■ VERIFIED DELIVERY</p>
            <p className="text-sm text-slate-200">
              Direct admin verification &amp; unique one-time game activation code.
            </p>
          </div>
        </div>

        <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-4">
          <EnterButton />
          <Link href="/buy" className="voxel-btn voxel-btn-gold btn-big">
            BUY — ₹299
          </Link>
        </div>
      </div>
    </main>
  );
}
