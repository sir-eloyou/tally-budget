"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface Moment {
  src: string;
  alt: string;
  tag: string;
  title: string;
  caption: string;
}

/**
 * Swipeable photo carousel. Native horizontal scrolling (with scroll snap) does
 * the work on touch, the arrows step one card at a time on desktop.
 */
export function MomentsCarousel({ moments }: { moments: readonly Moment[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);

  const syncEdges = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const max = track.scrollWidth - track.clientWidth;
    setAtStart(track.scrollLeft <= 2);
    setAtEnd(track.scrollLeft >= max - 2);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    syncEdges();
    track.addEventListener("scroll", syncEdges, { passive: true });
    window.addEventListener("resize", syncEdges);
    return () => {
      track.removeEventListener("scroll", syncEdges);
      window.removeEventListener("resize", syncEdges);
    };
  }, [syncEdges]);

  function step(direction: 1 | -1) {
    const track = trackRef.current;
    if (!track) return;
    const card = track.querySelector<HTMLElement>(".moment-card");
    const gap = 18;
    const distance = card ? card.offsetWidth + gap : track.clientWidth * 0.8;
    track.scrollBy({ left: distance * direction, behavior: "smooth" });
  }

  return (
    <div
      className="moments-carousel"
      role="region"
      aria-roledescription="carousel"
      aria-label="Church and activity moments"
    >
      <div className="moments-toolbar">
        <button
          type="button"
          className="carousel-arrow"
          onClick={() => step(-1)}
          disabled={atStart}
          aria-label="Previous photos"
        >
          <ChevronLeft size={19} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="carousel-arrow"
          onClick={() => step(1)}
          disabled={atEnd}
          aria-label="Next photos"
        >
          <ChevronRight size={19} strokeWidth={2.4} aria-hidden="true" />
        </button>
      </div>

      <div className="moments-track" ref={trackRef} tabIndex={0}>
        {moments.map((moment) => (
          <figure key={moment.src} className="moment-card">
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
