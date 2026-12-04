"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function EnterButton() {
  const r = useRouter();
  const [go, setGo] = useState(false);

  return (
    <>
      <button
        type="button"
        className="voxel-btn voxel-btn-gold btn-big w-full sm:w-auto"
        onClick={() => {
          setGo(true);
          const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
          setTimeout(() => r.push("/buy"), reduced ? 0 : 650);
        }}
      >
        <span>⚔️</span>
        <span>ENTER &amp; BUY — ₹299</span>
      </button>
      {go && <div className="gate" aria-hidden="true" />}
    </>
  );
}
