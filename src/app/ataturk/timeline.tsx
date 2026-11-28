"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { SolidGlyph } from "@/components/glyph";
import styles from "./tribute.module.css";

const MOMENTS = [
  {
    year: "1881", date: "Salonica · Ottoman Empire", title: "Every beginning holds a possibility.",
    text: "Mustafa is born in Salonica, now Thessaloniki, to Ali Rıza Efendi and Zübeyde Hanım. His path through school and military education would take him from this city to the centre of a nation’s history.",
    note: "A childhood in Salonica. A future still unwritten.",
  },
  {
    year: "1919", date: "19 May · Samsun", title: "The first step towards independence.",
    text: "Mustafa Kemal arrives in Samsun. The date becomes a defining milestone of the national struggle, followed by the Amasya Circular and the congresses of Erzurum and Sivas.",
    note: "A journey that became a movement.",
  },
  {
    year: "1920", date: "23 April · Ankara", title: "A nation finds its voice.",
    text: "The Grand National Assembly opens in Ankara. At the heart of the national struggle, it establishes a new centre of political authority rooted in national sovereignty.",
    note: "Sovereignty belongs to the nation.",
  },
  {
    year: "1923", date: "29 October · Ankara", title: "A republic. A new horizon.",
    text: "The Republic of Türkiye is proclaimed, and Mustafa Kemal is elected its first president. After the War of Independence, a new chapter begins: building the institutions and future of a modern republic.",
    note: "The beginning of the Republic of Türkiye.",
  },
  {
    year: "1928", date: "1 November · Türkiye", title: "New letters. New possibilities.",
    text: "The new Latin-based Turkish alphabet is adopted. Atatürk personally demonstrates the letters at blackboards across the country, making education a visible part of the republic’s transformation.",
    note: "An alphabet reform with learning at its heart.",
  },
  {
    year: "1938", date: "10 November · İstanbul", title: "A life ends. A legacy continues.",
    text: "Atatürk dies at Dolmabahçe Palace at 09:05. Each year on 10 November, people across Türkiye pause to remember him. His resting place, Anıtkabir in Ankara, remains a place of remembrance.",
    note: "1881–1938. Remembered across generations.",
  },
] as const;

export function MemorialTimeline() {
  const [selected, setSelected] = useState(3);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const moment = MOMENTS[selected];

  function select(index: number, focus = false) {
    setSelected(index);
    if (focus) buttons.current[index]?.focus({ preventScroll: true });
    buttons.current[index]?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % MOMENTS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + MOMENTS.length) % MOMENTS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = MOMENTS.length - 1;
    else return;
    event.preventDefault();
    select(next, true);
  }

  return (
    <div className={styles.timeline}>
      <div className={styles.timelineTabs} role="tablist" aria-label="Milestones in Atatürk’s life">
        {MOMENTS.map((item, index) => (
          <button
            key={item.year}
            ref={(node) => { buttons.current[index] = node; }}
            type="button"
            role="tab"
            id={`year-${item.year}`}
            aria-controls="timeline-panel"
            aria-selected={selected === index}
            tabIndex={selected === index ? 0 : -1}
            onClick={() => select(index)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            <span className={styles.yearDot} /><span>{item.year}</span>
          </button>
        ))}
      </div>
      <div className={styles.timelinePanel} id="timeline-panel" role="tabpanel" aria-labelledby={`year-${moment.year}`} tabIndex={0}>
        <div className={styles.timelineYear} aria-hidden="true">{moment.year}<span>{String(selected + 1).padStart(2, "0")} / 06</span></div>
        <div className={styles.timelineContent} key={moment.year}>
          <p className={styles.timelineDate}>{moment.date}</p>
          <h3>{moment.title}</h3>
          <p className={styles.timelineDescription}>{moment.text}</p>
          <p className={styles.timelineNote}><span />{moment.note}</p>
        </div>
      </div>
      <div className={styles.timelineBottom}>
        <p>Select a year to explore the story.</p>
        <div className={styles.timelineControls}>
          <button type="button" aria-label="Previous milestone" disabled={selected === 0} onClick={() => select(selected - 1)}><SolidGlyph name="arrow-left" /></button>
          <button type="button" aria-label="Next milestone" disabled={selected === MOMENTS.length - 1} onClick={() => select(selected + 1)}><SolidGlyph name="arrow-right" /></button>
        </div>
      </div>
    </div>
  );
}
