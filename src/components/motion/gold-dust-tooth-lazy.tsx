"use client";

import dynamic from "next/dynamic";

/** Loads three.js only when the scene is actually shown, and never on the server. */
export const GoldDustToothLazy = dynamic(() => import("@/components/motion/gold-dust-tooth").then((m) => m.GoldDustTooth), {
  ssr: false,
});
