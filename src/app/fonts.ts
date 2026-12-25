import { Inter, Inter_Tight, JetBrains_Mono } from "next/font/google";

// Inter for running text and UI, Inter Tight only for big display headlines.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const interTight = Inter_Tight({ subsets: ["latin"], variable: "--font-inter-tight" });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono-jb" });

/** For <html>, in the root layout and in global-error.tsx, which replaces it. */
export const fontVariables = `${inter.variable} ${interTight.variable} ${mono.variable}`;
