import { useEffect, useState } from "react";
import { useLanguage } from "../LanguageContext";

type Chapter = { id: string; label: string };

export default function AuChapterNavigation({ chapters }: { chapters: Chapter[] }) {
  const { language } = useLanguage();
  const [activeId, setActiveId] = useState(chapters[0]?.id);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      let current = chapters[0]?.id;
      const threshold = Math.min(window.innerHeight * 0.25, 180);
      for (const chapter of chapters) {
        if ((document.getElementById(chapter.id)?.getBoundingClientRect().top ?? Infinity) <= threshold) {
          current = chapter.id;
        }
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        current = chapters.at(-1)?.id ?? current;
      }
      setActiveId(current);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    const observer = new ResizeObserver(schedule);
    const entry = document.querySelector(".au-archive--entry");
    if (entry) observer.observe(entry);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      observer.disconnect();
    };
  }, [chapters]);

  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
    setActiveId(id);
    setOpen(false);
  };
  const label = language === "vi" ? "Các mục trong AU" : "AU chapters";

  return (
    <div className="au-chapter-navigation">
      <nav className="brief-chapter-rail" aria-label={label}>
        {chapters.map((chapter) => (
          <button key={chapter.id} type="button"
            className={`brief-chapter-rail-item${activeId === chapter.id ? " is-active" : ""}`}
            aria-current={activeId === chapter.id ? "location" : undefined}
            onClick={() => jump(chapter.id)}>{chapter.label}</button>
        ))}
      </nav>
      <div className="brief-chapter-mobile-jump-wrap" onMouseLeave={() => setOpen(false)}
        onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}
        onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
        <button type="button" className="home-journey-chapter-trigger" aria-expanded={open}
          aria-label={label} onClick={() => setOpen((value) => !value)}>
          <span className="home-journey-chapter-trigger-kicker">{language === "vi" ? "Chapter" : "Chapter"}</span>
          <span className="home-journey-chapter-trigger-current">{chapters.find((chapter) => chapter.id === activeId)?.label}</span>
          <span className="home-journey-chapter-trigger-caret" aria-hidden="true">{open ? "−" : "+"}</span>
        </button>
        {open && <nav className="home-journey-chapter-menu open" aria-label={label}>
          {chapters.map((chapter, index) => (
            <button key={chapter.id} type="button"
              className={`home-journey-chapter-option${activeId === chapter.id ? " is-active" : ""}`}
              aria-current={activeId === chapter.id ? "location" : undefined}
              onClick={() => jump(chapter.id)}>
              <span className="home-journey-chapter-option-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
              <span>{chapter.label}</span>
            </button>
          ))}
        </nav>}
      </div>
    </div>
  );
}
