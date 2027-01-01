'use client';
import { useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { CHAPTERS, NODES } from '../lib/story';
import { Network, type FailMode } from './network';

export function ScrollStory() {
  const section = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [chapter, setChapter] = useState(0);
  const [selected, setSelected] = useState(5);
  const [mode, setMode] = useState<FailMode>('closed');
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(max-width: 700px)');
    const apply = () => {
      setNarrow(query.matches);
    };
    apply();
    query.addEventListener('change', apply);
    return () => {
      query.removeEventListener('change', apply);
    };
  }, []);

  useEffect(() => {
    // With reduced motion nothing is pinned and the chapter buttons switch instead.
    if (reduced) return;
    const update = () => {
      const box = section.current?.getBoundingClientRect();
      if (!box) return;
      const progress = -box.top / Math.max(1, box.height - innerHeight);
      setChapter(Math.min(2, Math.max(0, Math.floor(progress * 3))));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [reduced]);

  const choose = (index: number) => {
    const element = section.current;
    if (reduced || !element) {
      setChapter(index);
      return;
    }
    const travel = element.offsetHeight - innerHeight;
    window.scrollTo({ top: element.offsetTop + travel * ((index + 0.5) / 3), behavior: 'smooth' });
  };

  const current = CHAPTERS[chapter] ?? CHAPTERS[0];

  return (
    <section ref={section} className="gateflow-story" id="gateflow-system">
      <div className="gateflow-story-sticky">
        <div className="gateflow-section-top">
          <span className="gateflow-eyebrow">01 / How it fits together</span>
          <span className="gateflow-tag">Local cluster setup</span>
        </div>
        <div className="gateflow-story-heading">
          <h2>{current?.title}</h2>
          <p>{current?.text}</p>
        </div>
        {chapter === 2 && (
          <div className="gateflow-toggle" role="group" aria-label="When Redis is unreachable">
            <button
              aria-pressed={mode === 'closed'}
              onClick={() => {
                setMode('closed');
              }}
            >
              Fail closed
            </button>
            <button
              aria-pressed={mode === 'open'}
              onClick={() => {
                setMode('open');
              }}
            >
              Fail open
            </button>
            <span role="status">
              {mode === 'closed'
                ? '503: requests are refused'
                : 'Requests pass, and nothing is counted'}
            </span>
          </div>
        )}
        <div className="gateflow-story-graph">
          <Network
            chapter={chapter}
            mode={mode}
            narrow={narrow}
            selected={selected}
            onSelect={setSelected}
          />
        </div>
        <div className="gateflow-story-bottom">
          <div className="gateflow-chapters" role="group" aria-label="Chapter">
            {CHAPTERS.map((item, i) => (
              <button
                key={item.title}
                aria-pressed={chapter === i}
                aria-label={item.title}
                onClick={() => {
                  choose(i);
                }}
              >
                0{i + 1}
              </button>
            ))}
          </div>
          <p className="gateflow-detail" aria-live="polite">
            <strong>{NODES[selected]?.label}</strong> {NODES[selected]?.detail}
          </p>
        </div>
      </div>
    </section>
  );
}
