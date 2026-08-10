import React from "react";

interface KienSangLogoProps {
  className?: string;
  size?: number;
  theme?: "green" | "purple" | "orange" | "blue";
  showText?: boolean;
  lang?: "en" | "vi";
  onClick?: () => void;
}

export default function KienSangLogo({
  className = "",
  size = 48,
  theme = "green",
  showText = false,
  lang = "en",
  onClick,
}: KienSangLogoProps) {
  // Theme coloring for logo background circle / accents
  const colors = {
    green: { bg: "bg-emerald-600", text: "text-emerald-600", light: "#ecfdf5", dark: "#059669" },
    purple: { bg: "bg-violet-600", text: "text-violet-600", light: "#f5f3ff", dark: "#7c3aed" },
    orange: { bg: "bg-orange-600", text: "text-orange-600", light: "#fff7ed", dark: "#ea580c" },
    blue: { bg: "bg-blue-600", text: "text-blue-600", light: "#eff6ff", dark: "#2563eb" },
  }[theme];

  return (
    <div
      onClick={onClick}
      className={`flex items-center space-x-3 select-none ${className} ${onClick ? "cursor-pointer" : ""}`}
    >
      <div
        className="relative flex items-center justify-center shrink-0 rounded-full shadow-md overflow-hidden bg-white border border-slate-100 transition-transform duration-300 hover:scale-105"
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Outer Border Circle */}
          <circle cx="50" cy="50" r="46" fill="#ffffff" stroke="#0f172a" strokeWidth="5" />
          
          {/* Inner Accent Ring */}
          <circle cx="50" cy="50" r="40" fill="none" stroke="#334e68" strokeWidth="1" strokeDasharray="3 1.5" />
          
          {/* Tech/Circuit Background Traces */}
          <path d="M 22 42 L 30 42 L 34 38" stroke="#f1f5f9" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <circle cx="34" cy="38" r="1.5" fill="#e2e8f0" />
          <path d="M 78 45 L 72 45 L 68 41" stroke="#f1f5f9" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <circle cx="68" cy="41" r="1.5" fill="#e2e8f0" />
          <path d="M 20 54 L 27 54 L 30 57" stroke="#f1f5f9" strokeWidth="1.2" fill="none" strokeLinecap="round" />
          <circle cx="30" cy="57" r="1.5" fill="#e2e8f0" />

          {/* Abdomen of the Ant (bottom-right) */}
          <ellipse cx="44" cy="74" rx="9" ry="12" fill="#f97316" transform="rotate(-30 44 74)" />
          {/* Abdomen stripes */}
          <path d="M 38 68 Q 44 72 48 78" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M 42 74 Q 48 78 52 84" stroke="#2563eb" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          
          {/* Ant Legs */}
          <path d="M 32 60 Q 24 64 19 71" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M 36 64 Q 30 72 27 79" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" fill="none" />

          {/* Ant Character Head and Body */}
          {/* Torso/Shirt */}
          <path d="M 35 49 Q 42 63 50 51" stroke="#1e293b" strokeWidth="2" fill="#ffffff" />
          <path d="M 35 49 Q 42 56 47 47" fill="#f97316" />

          {/* Head base */}
          <circle cx="50" cy="40" r="15" fill="#f97316" stroke="#0f172a" strokeWidth="2" />
          
          {/* Antennae */}
          <path d="M 46 26 Q 42 16 34 18" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          <path d="M 54 26 Q 58 16 66 18" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" fill="none" />
          {/* Antennae tips - Blue */}
          <circle cx="34" cy="18" r="3.2" fill="#2563eb" stroke="#0f172a" strokeWidth="1.5" />
          <circle cx="66" cy="18" r="3.2" fill="#2563eb" stroke="#0f172a" strokeWidth="1.5" />
          
          {/* Big Shiny Scholar Eyes */}
          {/* Left Eye */}
          <circle cx="43" cy="36" r="5.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="43" cy="36" r="3.5" fill="#0f172a" />
          <circle cx="41.5" cy="34.5" r="1.3" fill="#ffffff" />
          <circle cx="44" cy="37" r="0.6" fill="#ffffff" />
          {/* Right Eye */}
          <circle cx="57" cy="36" r="5.5" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
          <circle cx="57" cy="36" r="3.5" fill="#0f172a" />
          <circle cx="55.5" cy="34.5" r="1.3" fill="#ffffff" />
          <circle cx="58" cy="37" r="0.6" fill="#ffffff" />
          
          {/* Smile */}
          <path d="M 47 45 Q 50 48 53 45" stroke="#0f172a" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          
          {/* Left Arm & Fist (fist raised on the left) */}
          <path d="M 36 48 Q 28 50 28 54" stroke="#0f172a" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <path d="M 36 48 Q 28 50 28 54" stroke="#f97316" strokeWidth="3" strokeLinecap="round" fill="none" />
          <circle cx="28" cy="54" r="3" fill="#f97316" stroke="#0f172a" strokeWidth="1.5" />
          
          {/* Right Arm holding pen */}
          <path d="M 64 47 Q 71 44 73 38" stroke="#0f172a" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <path d="M 64 47 Q 71 44 73 38" stroke="#f97316" strokeWidth="3" strokeLinecap="round" fill="none" />
          {/* Hand grasping the pen */}
          <circle cx="73" cy="38" r="3.2" fill="#f97316" stroke="#0f172a" strokeWidth="1.5" />
          
          {/* Fountain Pen (slanted) */}
          <g transform="translate(68, 16) rotate(15)">
            {/* Pen body */}
            <rect x="2" y="10" width="4.5" height="18" rx="1" fill="#1e3a8a" stroke="#0f172a" strokeWidth="1.5" />
            {/* Gold Nib */}
            <path d="M 2 10 L 4.25 4 L 6.5 10 Z" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.2" />
            {/* Ink Line */}
            <line x1="4.25" y1="4.5" x2="4.25" y2="8" stroke="#0f172a" strokeWidth="1" />
          </g>
          
          {/* Sparkles of Creativity above Nib */}
          <path d="M 76 12 L 77.2 14 L 79 14.5 L 77.2 15 L 76 17 L 74.8 15 L 73 14.5 L 74.8 14 Z" fill="#fbbf24" />
          
          {/* Curved Text Path for "WRITING COACH" on the bottom rim */}
          <path id="kien-sang-text-path" d="M 17 67 A 33 33 0 0 0 83 67" fill="none" />
          <text className="font-sans font-black tracking-[0.08em] text-[7.2px] fill-[#0f172a]">
            <textPath href="#kien-sang-text-path" startOffset="50%" textAnchor="middle">
              WRITING COACH
            </textPath>
          </text>
        </svg>

        {/* Small Active Light representing AI Live Core */}
        <span className="absolute bottom-1 right-1 flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
        </span>
      </div>

      {showText && (
        <div>
          <h1 className="text-base font-extrabold text-slate-800 tracking-tight flex items-center space-x-1.5">
            <span>F-Write</span>
          </h1>
          <p className="text-[10px] text-slate-400 leading-none mt-1">
            Writing Coach
          </p>
        </div>
      )}
    </div>
  );
}
