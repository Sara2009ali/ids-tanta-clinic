"use client";

import dynamic from "next/dynamic";

/** Loads three.js only when the emblem is actually shown, and never on the server. */
export const RoyalEmblemLazy = dynamic(() => import("@/components/motion/royal-emblem-3d").then((m) => m.RoyalEmblem3D), {
  ssr: false,
});
