import { useId, useLayoutEffect, useRef, useState } from "react";
import { useLanguage } from "../LanguageContext";

type Props = {
  sectionId?: string;
  label: string;
  paragraphs: string[];
  side?: "left" | "right";
};

export default function AuContextSection({ label, paragraphs, side = "left", sectionId }: Props) {
  const { language } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;

    const measure = () => {
      const previewHeight = parseFloat(getComputedStyle(body).lineHeight) * 6;
      setCanExpand(body.scrollHeight > previewHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [paragraphs]);

  return (
    <section id={sectionId} className={`au-context-section au-context-section--${side}`} aria-labelledby={`${id}-label`}>
      <h2 id={`${id}-label`} className="au-card__label">{label}</h2>
      <div
        ref={bodyRef}
        id={`${id}-body`}
        className={`au-context-section__body${canExpand && !expanded ? " is-collapsed" : ""}`}
      >
        {paragraphs.map((paragraph, index) => (
          <p key={index} className="au-card__paragraph">{paragraph}</p>
        ))}
      </div>
      {canExpand && (
        <button
          type="button"
          className="au-context-section__toggle"
          aria-expanded={expanded}
          aria-controls={`${id}-body`}
          onClick={() => setExpanded((value) => !value)}
        >
          {language === "vi"
            ? expanded ? "Thu gọn" : "Xem full"
            : expanded ? "View less" : "View full"}
          <span aria-hidden="true">{expanded ? "↑" : "↓"}</span>
        </button>
      )}
    </section>
  );
}
