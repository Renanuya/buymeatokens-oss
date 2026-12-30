import type { NextConfig } from "next";
import { CSP_HEADER, scriptPolicy } from "./src/lib/csp";

const nextConfig: NextConfig = {
  images: {
    qualities: [75, 90],
    // The only local files the image optimizer may copy. It keeps what it fetches for hours, so it must not be able to
    // fetch uploaded photos (/api/avatar), which have to go when their account does.
    localPatterns: [{ pathname: "/ataturk/**", search: "" }],
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com", port: "", pathname: "/u/*", search: "?v=4" },
    ],
  },
  async headers() {
    // funding.json (https://fundingjson.org) and its ownership proof are read by
    // directories and validators, some of them in the browser.
    return [
      {
        // Not the API: its routes set their own, stricter where they serve uploaded photos.
        source: "/((?!api/).*)",
        headers: [
          // Only this site may show its pages in a frame, so nobody can lay their own buttons over ours.
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          // On trial: it reports and blocks nothing. src/proxy.ts replaces it with a stricter one where it can.
          { key: CSP_HEADER, value: scriptPolicy() },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/funding.json",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        source: "/.well-known/funding-manifest-urls",
        headers: [
          { key: "Content-Type", value: "text/plain; charset=utf-8" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
};

export default nextConfig;
