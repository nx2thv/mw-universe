import "./about-them.css";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { useLanguage } from "../LanguageContext";
import PageCredit from "../components/PageCredit";
import UniversalTopBar from "../components/UniversalTopBar";
import { getBriefFocusHub } from "../lib/briefFocus";
import { supabase } from "../lib/supabaseClients";
import AuContextSection from "../components/AuContextSection";
import AuCommissionArchive from "../components/AuCommissionArchive";
import AuChapterNavigation from "../components/AuChapterNavigation";
import auBackgroundVideo from "../../assets/au1-background-small.m4v?url";

import { getAuEntries, getAuReferenceFromPath, localizeAuEntry, matchesAu, type AuEntry, type AuRow } from "../lib/auEntries";

type DustSpec = {
  left: string;
  top: string;
  size: string;
  duration: string;
  delay: string;
  driftX: string;
  driftY: string;
};

const dustSpecs: DustSpec[] = [
  { left: "12%", top: "18%", size: "2px", duration: "18s", delay: "-4s", driftX: "18px", driftY: "-26px" },
  { left: "24%", top: "72%", size: "3px", duration: "24s", delay: "-10s", driftX: "-14px", driftY: "-34px" },
  { left: "38%", top: "28%", size: "2px", duration: "20s", delay: "-7s", driftX: "12px", driftY: "-22px" },
  { left: "52%", top: "82%", size: "2px", duration: "28s", delay: "-14s", driftX: "-10px", driftY: "-42px" },
  { left: "66%", top: "22%", size: "3px", duration: "22s", delay: "-11s", driftX: "20px", driftY: "-18px" },
  { left: "78%", top: "64%", size: "2px", duration: "26s", delay: "-9s", driftX: "-16px", driftY: "-28px" },
  { left: "88%", top: "34%", size: "2px", duration: "19s", delay: "-6s", driftX: "10px", driftY: "-20px" },
];

const translations = {
  en: {
    titleLabel: "rorrim world",
    intro:
      "\"...mirror symmetry implies that the masses and couplings of the particles in the mirror sector are exactly the same as the corresponding ones in the ordinary sector... it is an exact, unbroken symmetry of the theory.\"",
    citation: "R. Foot, 2004",
    jumpLabel: "Jump to an AU",
    archiveHeading: "Them in this universe",
    loading: "Loading...",
    loadError: "Could not load the AU archive.",
    retry: "Try again",
    noAus: "No AUs have been published yet.",
    unavailable: "This AU is unavailable or has not been published.",
  },
  vi: {
    titleLabel: "rorrim world",
    intro:
      "\"...lý thuyết đối xứng gương cho rằng mọi hạt tồn tại trong thế giới phản chiếu đều mang cùng một khối lượng và bản chất như phiên bản của chúng ở thế giới thông thường... một sự đối xứng hoàn hảo không thể phá vỡ.\"",
    citation: "R. Foot, 2004",
    jumpLabel: "Đi tới AU",
    archiveHeading: "Họ trong AU nì",
    loading: "Loading...",
    loadError: "Không thể tải kho AU.",
    retry: "Thử lại",
    noAus: "Chưa có AU nào được xuất bản.",
    unavailable: "AU này không khả dụng hoặc chưa được xuất bản.",
  },
} as const;

function sectionSide(index: number): "left" | "right" {
  return index % 2 === 0 ? "left" : "right";
}

export default function AuArchive() {
  const { language } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();
  const { slug } = useParams<{ slug: string }>();
  const params = new URLSearchParams(location.search);
  const focusIdeaId = params.get("focusIdea")?.trim();
  const requestedAu = slug || params.get("au")?.trim() || params.get("gate")?.trim();
  const [auRows, setAuRows] = useState<AuRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [expandedDesignAuId, setExpandedDesignAuId] = useState<string | null>(null);
  const [focusContext, setFocusContext] = useState<{ ideaId: string; auReference: string | null } | null>(null);
  const auEntries = useMemo(() => auRows.map((row) => localizeAuEntry(row, language)), [auRows, language]);
  const archiveRef = useRef<HTMLElement | null>(null);
  const t = translations[language] || translations.en;
  const focusContextReady = !focusIdeaId || focusContext?.ideaId === focusIdeaId;
  const focusedAuEntry = focusContextReady && focusIdeaId && focusContext?.auReference
    ? auEntries.find((entry) => matchesAu(entry, focusContext.auReference!))
    : null;
  const activeAuEntry = requestedAu
    ? auEntries.find((entry) => matchesAu(entry, requestedAu) && (!focusIdeaId || entry.id === focusedAuEntry?.id))
    : null;
  const showWelcome = !activeAuEntry;
  const showChapterNavigation = (activeAuEntry?.contextSections.length ?? 0) >= 3;
  const chapters = useMemo(() => activeAuEntry ? [
    ...activeAuEntry.contextSections.map((section) => ({ id: `au-context-${section.id}`, label: section.navLabel })),
    ...(activeAuEntry.hasAlternativeDesign ? [{ id: "au-design", label: "Design" }] : []),
    { id: "au-commissions", label: "GLIMPSES" },
  ] : [], [activeAuEntry, language]);
  const requestedAuMissing = Boolean((requestedAu || focusIdeaId) && !activeAuEntry);
  const visibleDesignCount = activeAuEntry
    ? expandedDesignAuId === activeAuEntry.id
      ? activeAuEntry.designImages.length
      : Math.min(2, activeAuEntry.designImages.length)
    : 0;
  const archiveLoading = (isLoading || !focusContextReady) && !loadError;
  const showIndexState = archiveLoading || loadError || requestedAuMissing || auEntries.length === 0;

  const getAuHref = (entry: AuEntry) => {
    const search = new URLSearchParams(location.search);
    search.delete("au");
    search.delete("gate");
    const query = search.toString();
    return `/au/${encodeURIComponent(entry.slug)}${query ? `?${query}` : ""}${location.hash}`;
  };
  const destinationAuEntry = focusIdeaId ? focusedAuEntry : activeAuEntry;
  const activeAuHref = destinationAuEntry ? getAuHref(destinationAuEntry) : null;

  const renderIndexEntry = (entry: AuEntry) => {
    const disabled = Boolean(focusIdeaId && entry.id !== focusedAuEntry?.id);
    const className = `au-archive__index-link${activeAuEntry?.id === entry.id ? " is-active" : ""}${disabled ? " is-disabled" : ""}`;
    const content = <>
      <span className="au-archive__index-thumb" aria-hidden="true">
        {entry.indexImage ? <img src={entry.indexImage} alt="" loading="lazy" /> : <span>{entry.code}</span>}
      </span>
      <span className="au-archive__index-name">{entry.shortTitle}</span>
    </>;
    return disabled
      ? <span key={entry.id} className={className} role="link" aria-disabled="true">{content}</span>
      : <Link key={entry.id} to={getAuHref(entry)} className={className}>{content}</Link>;
  };

  useEffect(() => {
    let cancelled = false;
    async function loadArchive() {
      setIsLoading(true);
      setLoadError(false);
      try {
        const [rows, focusResult] = await Promise.all([
          getAuEntries(),
          focusIdeaId
            ? supabase.from("commission_ideas").select("au_path").eq("id", focusIdeaId).maybeSingle<{ au_path: string | null }>()
            : Promise.resolve(null),
        ]);
        if (focusResult?.error) throw new Error(focusResult.error.message);
        if (!cancelled) {
          setAuRows(rows);
          setFocusContext(focusIdeaId ? {
            ideaId: focusIdeaId,
            auReference: focusResult?.data?.au_path
              ? getAuReferenceFromPath(focusResult.data.au_path, window.location.origin)
              : null,
          } : null);
        }
      } catch (error) {
        console.error("Could not load AU archive:", error);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    void loadArchive();
    return () => { cancelled = true; };
  }, [loadAttempt, focusIdeaId]);

  useEffect(() => {
    if (activeAuHref && activeAuHref !== `${location.pathname}${location.search}${location.hash}`) {
      navigate(activeAuHref, { replace: true });
    }
  }, [activeAuHref, location.pathname, location.search, location.hash, navigate]);

  useEffect(() => {
    setExpandedDesignAuId(null);
    if (activeAuEntry) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [activeAuEntry?.id]);

  return (
    <main
      ref={archiveRef}
      className={`au-archive ${showWelcome ? "au-archive--welcome" : "au-archive--entry"}${showChapterNavigation ? " au-archive--with-chapters" : ""} about-portal relative min-h-screen overflow-hidden text-[#f2ede2]`}
      data-custom-background={activeAuEntry?.theme.background ? "" : undefined}
      data-custom-text={activeAuEntry?.theme.text ? "" : undefined}
      data-custom-accent={activeAuEntry?.theme.accent ? "" : undefined}
      data-header-follows-text={activeAuEntry?.theme.headerFollowsText ? "" : undefined}
      style={activeAuEntry ? {
        "--au-bg": activeAuEntry.theme.background ?? undefined,
        "--au-ink": activeAuEntry.theme.text ?? undefined,
        "--au-accent": activeAuEntry.theme.accent ?? undefined,
        "--au-heading": activeAuEntry.theme.heading ?? undefined,
      } as CSSProperties : undefined}
    >
      <UniversalTopBar titleDestination={focusIdeaId ? getBriefFocusHub(focusIdeaId) : undefined} />
      {showChapterNavigation && <AuChapterNavigation key={activeAuEntry?.id} chapters={chapters} />}
      <div className="about-portal__vignette pointer-events-none fixed inset-0" aria-hidden="true" />
      <div className="about-portal__grain pointer-events-none fixed inset-0" aria-hidden="true" />

      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        {dustSpecs.map((spec, index) => (
          <span
            key={`${spec.left}-${spec.top}-${index}`}
            className="about-portal__dust"
            style={{
              left: spec.left,
              top: spec.top,
              width: spec.size,
              height: spec.size,
              animationDuration: spec.duration,
              animationDelay: spec.delay,
              ["--dust-x" as string]: spec.driftX,
              ["--dust-y" as string]: spec.driftY,
            }}
          />
        ))}
      </div>

      {showWelcome ? (
        <section className="au-archive__welcome" aria-labelledby="au-archive-title">
          <video
            className="au-archive__background-video"
            src={auBackgroundVideo}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
            data-credit="Background video by Colin Jones"
            aria-hidden="true"
          />
          <div className="au-archive__hero">
            <h1 id="au-archive-title" className="au-archive__title portal-fade-up" aria-label={t.titleLabel}>
              <span className="au-archive__title-reflection-word">rorri<span className="au-archive__title-accent">m</span></span>
              <span className="au-archive__title-world"><span className="au-archive__title-accent">w</span>orld</span>
            </h1>
            <div className="au-archive__intro-wrap portal-fade-up portal-fade-up--subheading">
              <p className="au-archive__intro">{t.intro}</p>
              <p className="au-archive__citation">{t.citation}</p>
            </div>
          </div>

          <nav className={`au-archive__index${showIndexState ? " au-archive__index--state" : ""} portal-fade-up portal-fade-up--choices`} aria-label={t.jumpLabel} aria-busy={archiveLoading}>
            {showIndexState && (
              <div className={`au-archive__load-state${archiveLoading ? " au-archive__load-state--loading" : ""}`} role={loadError ? "alert" : "status"}>
                <span>
                  {archiveLoading ? t.loading : loadError ? t.loadError : requestedAuMissing ? t.unavailable : t.noAus}
                </span>
                {loadError && (
                  <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
                    {t.retry}
                  </button>
                )}
              </div>
            )}
            {!showIndexState && auEntries.map(renderIndexEntry)}
          </nav>
        </section>
      ) : null}


      {!showWelcome ? (
        <section className="au-archive__shelf portal-fade-up portal-fade-up--choices" aria-label={t.titleLabel}>
          {activeAuEntry ? (
            <article key={activeAuEntry.id} id={activeAuEntry.id} className="au-card au-card--stagger">
              <header className="au-entry-hero">
                <div className="au-entry-hero__intro">
                  <p className="au-entry-hero__code">{activeAuEntry.code}</p>
                  <h1 className="au-entry-hero__title">{activeAuEntry.title}</h1>
                  {activeAuEntry.premise && (
                    <p className="au-entry-hero__subtitle">{activeAuEntry.premise}</p>
                  )}
                </div>
                {activeAuEntry.motifs.length > 0 && (
                  <ul className="au-entry-hero__tags" aria-label={language === "vi" ? "Chủ đề" : "Themes"}>
                    {activeAuEntry.motifs.map((motif, index) => (
                      <li key={index}>{motif}</li>
                    ))}
                  </ul>
                )}
              </header>

              <div className="au-card__body">
                {activeAuEntry.contextSections.length > 0 && <div className="au-card__text">
                  {activeAuEntry.contextSections.map((section, index) => (
                    <AuContextSection key={section.id} sectionId={`au-context-${section.id}`} label={section.label} paragraphs={section.paragraphs} side={sectionSide(index)} />
                  ))}
                </div>}

                {activeAuEntry.hasAlternativeDesign && (
                  <AuCommissionArchive
                    key={`${activeAuEntry.id}-designs`}
                    sectionId="au-design"
                    commissions={activeAuEntry.designImages}
                    heading={language === "vi" ? "Design" : "Design"}
                    startSide={sectionSide(activeAuEntry.contextSections.length)}
                    onExpandedChange={(expanded) => setExpandedDesignAuId(expanded ? activeAuEntry.id : null)}
                  />
                )}
                <AuCommissionArchive
                  key={activeAuEntry.id}
                  sectionId="au-commissions"
                  commissions={activeAuEntry.commissions}
                  heading={activeAuEntry.commissions.length > 0 ? t.archiveHeading : undefined}
                  startSide={sectionSide(activeAuEntry.contextSections.length + (activeAuEntry.hasAlternativeDesign ? Math.max(1, visibleDesignCount) : 0))}
                />
              </div>

            </article>
          ) : null}
        </section>
      ) : null}

      {!showWelcome ? (
        <nav className="au-archive__index portal-fade-up portal-fade-up--choices" aria-label={t.jumpLabel}>
          {auEntries.map(renderIndexEntry)}
        </nav>
      ) : null}

      <div className="au-archive__credit">
        <PageCredit tone="on-dark" className="page-credit--bottom" />
      </div>

    </main>
  );
}
