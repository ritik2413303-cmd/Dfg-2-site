"use client";

export function SwordWitchSpinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        aria-hidden="true"
        viewBox="0 0 96 40"
        className="w-16 h-7 shrink-0 overflow-visible"
      >
        <defs>
          <style>{`
            @keyframes dfg-hero-lunge {
              0%, 100% { transform: translate(0px, 0px); }
              45% { transform: translate(7px, 0px); }
            }
            @keyframes dfg-sword-slash {
              0%, 100% { transform: rotate(-55deg); }
              45% { transform: rotate(38deg); }
            }
            @keyframes dfg-witch-float {
              0%, 100% { transform: translate(0px, 0px); }
              45% { transform: translate(2px, -3px); }
              55% { transform: translate(5px, -1px); }
            }
            @keyframes dfg-spark-hit {
              0%, 35% { opacity: 0; transform: scale(0.4); }
              50% { opacity: 1; transform: scale(1.2); }
              80%, 100% { opacity: 0; transform: scale(0.2); }
            }
            .dfg-hero {
              transform-origin: 24px 28px;
              animation: dfg-hero-lunge 0.85s ease-in-out infinite;
            }
            .dfg-sword {
              transform-box: fill-box;
              transform-origin: 10% 90%;
              animation: dfg-sword-slash 0.85s ease-in-out infinite;
            }
            .dfg-witch {
              transform-origin: 72px 22px;
              animation: dfg-witch-float 0.85s ease-in-out infinite;
            }
            .dfg-spark {
              transform-box: fill-box;
              transform-origin: center;
              animation: dfg-spark-hit 0.85s ease-in-out infinite;
            }
          `}</style>
        </defs>

        {/* Hero with sword */}
        <g className="dfg-hero">
          {/* Head & helmet */}
          <circle cx="22" cy="13" r="5" fill="#f5d0a9" />
          <path d="M16 12 Q22 5 28 12 Z" fill="#94a3b8" />
          {/* Body / cloak */}
          <rect x="18" y="18" width="8" height="11" rx="2" fill="#6366f1" />
          {/* Legs */}
          <path d="M19 29 L16 37 M25 29 L29 37" stroke="#e2e8f0" strokeWidth="2.4" strokeLinecap="round" />

          {/* Sword */}
          <g className="dfg-sword">
            <rect x="26" y="18" width="18" height="2.8" rx="1" fill="#f8fafc" />
            <rect x="25" y="15.5" width="2.4" height="7.5" rx="1" fill="#fbbf24" />
            <polygon points="44,17.5 49,19.4 44,21.3" fill="#e2e8f0" />
          </g>
        </g>

        {/* Hit spark */}
        <g className="dfg-spark">
          <path
            d="M54 12 L56 17 L61 19 L56 21 L54 26 L52 21 L47 19 L52 17 Z"
            fill="#fde047"
          />
        </g>

        {/* Witch */}
        <g className="dfg-witch">
          {/* Hat */}
          <polygon points="72,3 61,15 83,15" fill="#3b0764" />
          <rect x="58" y="14" width="28" height="2.6" rx="1.3" fill="#7e22ce" />
          {/* Face */}
          <circle cx="72" cy="20" r="4.5" fill="#86efac" />
          {/* Robe */}
          <polygon points="65,25 79,25 83,37 61,37" fill="#581c87" />
          {/* Magic staff */}
          <line x1="62" y1="22" x2="58" y2="37" stroke="#c084fc" strokeWidth="2" strokeLinecap="round" />
          <circle cx="62" cy="20" r="2.5" fill="#f472b6" />
        </g>
      </svg>
      {label ? <span>{label}</span> : null}
    </span>
  );
}
