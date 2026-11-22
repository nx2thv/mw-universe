import { useId, useState } from "react";
import { useLanguage } from "../LanguageContext";
import type { AuEntry } from "../lib/auEntries";

type Props = {
  sectionId?: string;
  commissions: AuEntry["commissions"];
  heading?: string;
  startSide?: "left" | "right";
  onExpandedChange?: (expanded: boolean) => void;
};

export default function AuCommissionArchive({ commissions, heading, startSide = "right", onExpandedChange, sectionId }: Props) {
  const { language } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const visibleCommissions = expanded ? commissions : commissions.slice(0, 2);

  return (
    <section id={sectionId} className={`au-commission-archive au-commission-archive--${startSide}`} aria-labelledby={`${id}-label`}>
      <h2 id={`${id}-label`} className="au-card__label">
        {heading ?? (commissions.length > 0 ? "Archive" : language === "vi" ? "Chưa có gì để xem" : "Nothing to show yet")}
      </h2>
      {commissions.length > 0 && (
        <div id={`${id}-images`} className="au-commission-archive__images">
          {visibleCommissions.map((commission) => (
            <figure key={commission.id} className="au-commission-archive__artwork">
              <img src={commission.image} alt={commission.alt} loading="lazy" />
              <figcaption>
                {commission.title && <span className="au-commission-archive__title">{commission.title}</span>}
                <span className="au-commission-archive__credit">(A) {commission.artist}</span>
                {commission.note && <span className="au-commission-archive__note">{commission.note}</span>}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      {commissions.length > 2 && (
        <button
          type="button"
          className="au-context-section__toggle"
          aria-expanded={expanded}
          aria-controls={`${id}-images`}
          onClick={() => {
            const nextExpanded = !expanded;
            setExpanded(nextExpanded);
            onExpandedChange?.(nextExpanded);
          }}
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
