"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface Moment {
  src: string;
  alt: string;
  tag: string;
  title: string;
  caption: string;
}

/** Gap between cards in px — keep in sync with `.moments-track` in globals.css. */
const CARD_GAP = 18;
const AUTO_ADVANCE_MS = 4500;

/**
 * Endless photo carousel. The list is rendered three times and parked on the
 * middle copy, so stepping past either end is silently rewound by one copy and
 * the strip keeps moving forever. Swipe scrolls natively, arrows step one card,
 * and it auto-advances until hovered or focused.
 */
export function MomentsCarousel({ moments }: { moments: readonly Moment[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const copies = [...moments, ...moments, ...moments];

  /** Distance between the start of one copy and the next. */
  const copyWidth = useCallback(() => {
    const track = trackRef.current;
    if (!track) return 0;
    const first = track.children[0] as HTMLElement | undefined;
    const marker = track.children[moments.length] as HTMLElement | undefined;
    if (!first || !marker) return 0;
    return marker.offsetLeft - first.offsetLeft;
  }, [moments.length]);

  const step = useCallback((direction: 1 | -1) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.children[0] as HTMLElement | undefined;
    const distance = card ? card.offsetWidth + CARD_GAP : track.clientWidth * 0.8;
    track.scrollBy({ left: distance * direction, behavior: "smooth" });
  }, []);

  // Start on the middle copy so there is room to move in both directions.
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollLeft = copyWidth();
  }, [copyWidth]);

  // Rewind by a full copy once the strip settles on another copy, which looks
  // identical, so the loop never hits an edge.
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let settle: number | undefined;
    const normalize = () => {
      const width = copyWidth();
      if (!width) return;
      if (track.scrollLeft >= width * 2) {
        track.scrollLeft -= width;
      } else if (track.scrollLeft < width * 0.5) {
        track.scrollLeft += width;
      }
    };
    const onScroll = () => {
      window.clearTimeout(settle);
      settle = window.setTimeout(normalize, 140);
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      track.removeEventListener("scroll", onScroll);
      window.clearTimeout(settle);
    };
  }, [copyWidth]);

  useEffect(() => {
    if (paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      step(1);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [paused, step]);

  return (
    <div
      className="moments-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Church and activity moments"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="moments-toolbar">
        <button
          type="button"
          className="carousel-arrow"
          onClick={() => step(-1)}
          aria-label="Previous photos"
        >
          <ChevronLeft size={19} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="carousel-arrow"
          onClick={() => step(1)}
          aria-label="Next photos"
        >
          <ChevronRight size={19} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>

      <div className="moments-track" ref={trackRef} tabIndex={0}>
        {copies.map((moment, index) => (
          <figure
            key={`${index}-${moment.src}`}
            className="moment-card"
            aria-hidden={index >= moments.length ? true : undefined}
          >
            <div className="moment-photo">
              <span className="moment-tag">{moment.tag}</span>
              <Image
                src={moment.src}
                alt={moment.alt}
                width={1200}
                height={900}
                sizes="(max-width: 620px) 82vw, (max-width: 1024px) 50vw, 25vw"
              />
            </div>
            <figcaption className="moment-caption">
              <h3>{moment.title}</h3>
              <p>{moment.caption}</p>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
