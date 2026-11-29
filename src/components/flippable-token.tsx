"use client";

import { useId, useRef, useState, type CSSProperties } from "react";
import { TokenCoin } from "./icons";
import styles from "./flippable-token.module.css";

/** A little coin toss: the BMT face has a one-in-ten chance on every click. */
export function FlippableToken() {
  const id = useId();
  const busy = useRef(false);
  const [back, setBack] = useState(false);
  const [flip, setFlip] = useState<{ back: boolean; from: number; to: number } | null>(null);
  const [announcement, setAnnouncement] = useState("");

  function land(result: boolean) {
    setBack(result);
    setFlip(null);
    busy.current = false;
    setAnnouncement(result ? "BMT! You found the rare metallic token." : "AI token. Flip again!");
  }

  function toss() {
    if (busy.current) return;
    const result = Math.random() < 0.1;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      land(result);
      return;
    }
    busy.current = true;
    setAnnouncement("");
    setFlip({ back: result, from: back ? 180 : 0, to: 1800 + (result ? 180 : 0) });
  }

  const style = {
    "--flip-from": `${flip?.from ?? 0}deg`,
    "--flip-to": `${flip?.to ?? 0}deg`,
    "--rest-angle": back ? "180deg" : "0deg",
  } as CSSProperties;

  return (
    <>
      <button
        type="button"
        className={styles.button}
        aria-label="Flip the token"
        aria-disabled={Boolean(flip)}
        title="Flip the token"
        data-flipping={Boolean(flip)}
        data-face={back ? "bmt" : "spark"}
        onClick={toss}
        style={style}
      >
        <span
          className={styles.flight}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && flip) land(flip.back);
          }}
        >
          <span className={styles.coin} aria-hidden="true">
            <span className={styles.front}><TokenCoin className="size-full" /></span>
            <span className={styles.back}>
              <svg viewBox="0 0 64 64" className="size-full">
                <defs>
                  <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="#f9fbff" />
                    <stop offset=".3" stopColor="#8b94a4" />
                    <stop offset=".5" stopColor="#f1f5fc" />
                    <stop offset=".7" stopColor="#9ba5b6" />
                    <stop offset="1" stopColor="#e3e9f2" />
                  </linearGradient>
                  <linearGradient id={`${id}-face`} x1="0" y1="0" x2="1" y2="1">
                    <stop stopColor="#c0c8d4" />
                    <stop offset=".42" stopColor="#fff" />
                    <stop offset=".55" stopColor="#d5dde8" />
                    <stop offset="1" stopColor="#8a95a6" />
                  </linearGradient>
                </defs>
                <circle cx="32" cy="35" r="26" className={styles.edge} />
                <circle cx="32" cy="30.5" r="26" className={styles.rim} style={back ? { fill: `url(#${id}-rim)` } : undefined} />
                <circle cx="32" cy="30.5" r="20.5" className={styles.face} style={back ? { fill: `url(#${id}-face)` } : undefined} />
                <text x="32" y="31.5" dy=".35em" textAnchor="middle" className={styles.mark}>BMT</text>
              </svg>
            </span>
          </span>
        </span>
      </button>
      <span role="status" className="sr-only">{announcement}</span>
    </>
  );
}
