import {
    Routes,
    Route,
    UNSAFE_createBrowserHistory,
    unstable_HistoryRouter as HistoryRouter,
    useLocation,
    useNavigate,
} from "react-router";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LanguageProvider } from "../LanguageContext";
import UniversalTopBar from "../components/UniversalTopBar";
import Footer from "../components/Footer";
import DesktopChibi from "../components/DesktopChibi";
import type { RouteTransitionTone } from "../lib/routeTransitions";
import { getBriefFocusHub } from "../lib/briefFocus";

import Home from "../pages/Home";
import BriefPage from "../pages/BriefPage";
import MyCurrentIdeasPage from "../pages/MyCurrentIdeasPage";
import TheirStory from "../pages/TheirStory";
import AuArchive from "../pages/AuArchive";
import BriefLoadingPage from "../pages/BriefLoadingPage";
import BriefOpeningPage from "../pages/BriefOpeningPage";

function ScrollToTop() {
    const { pathname } = useLocation();

    useEffect(() => {
        window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    }, [pathname]);

    return null;
}

type RouteTransitionPhase = "leaving" | "arriving";
type RouteTransitionDetail = {
    to: string;
    tone?: RouteTransitionTone;
};
type ActiveRouteTransition = Required<RouteTransitionDetail> & {
    key: number;
    phase: RouteTransitionPhase;
};

const ROUTE_TRANSITION_NAV_DELAY_MS = 920;
const ROUTE_TRANSITION_TOTAL_MS = 1880;
const ROUTE_TRANSITION_PATHS = new Set([
    "/",
    "/ideas",
    "/marcus",
    "/william",
    "/story",
    "/au",
    "/brief-loading",
    "/combination",
    "/brief-opening",
]);

function isTransitionPath(pathname: string) {
    return ROUTE_TRANSITION_PATHS.has(pathname) || /^\/au\/[^/]+\/?$/.test(pathname);
}
const HOME_SHELL_BACKGROUND = [
    "radial-gradient(circle at 50% 36%, rgba(128, 106, 80, 0.12), transparent 34%)",
    "radial-gradient(circle at 50% 60%, rgba(0, 0, 0, 0.38), transparent 62%)",
    "radial-gradient(circle at center, transparent 0%, rgba(8, 7, 7, 0.14) 42%, rgba(3, 3, 3, 0.5) 100%)",
    "linear-gradient(180deg, #090808 0%, #0d0b0b 52%, #080707 100%)",
].join(", ");

type RouteShellTheme = {
    color: string;
    background: string;
};

function getRouteShellTheme(): RouteShellTheme {
    return {
        color: "#090808",
        background: HOME_SHELL_BACKGROUND,
    };
}

function applyDocumentShellTheme() {
    const theme = getRouteShellTheme();
    const html = document.documentElement;
    const body = document.body;
    const root = document.getElementById("root");
    const shellTargets = [html, body, root].filter(Boolean) as HTMLElement[];

    shellTargets.forEach((target) => {
        target.style.background = theme.background;
        target.style.backgroundColor = theme.color;
        target.style.backgroundAttachment = "fixed";
        target.style.colorScheme = "dark only";
    });

    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
        meta.content = theme.color;
    });
}

function normalizeTransitionPath(pathname: string) {
    return pathname.replace(/\/+$/, "") || "/";
}

const browserHistory = UNSAFE_createBrowserHistory({ v5Compat: true });
type AppHistory = typeof browserHistory;
type HistoryUpdate = Parameters<Parameters<AppHistory["listen"]>[0]>[0];

function shouldAnimatePathChange(fromPathname: string, toPathname: string) {
    const fromPath = normalizeTransitionPath(fromPathname);
    const toPath = normalizeTransitionPath(toPathname);

    if (fromPath === toPath) return false;
    if (!isTransitionPath(fromPath)) return false;
    if (!isTransitionPath(toPath)) return false;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;

    return true;
}

const transitionHistory: AppHistory = {
    get action() {
        return browserHistory.action;
    },
    get location() {
        return browserHistory.location;
    },
    createHref(to) {
        return browserHistory.createHref(to);
    },
    createURL(to) {
        return browserHistory.createURL(to);
    },
    encodeLocation(to) {
        return browserHistory.encodeLocation(to);
    },
    push(to, state) {
        browserHistory.push(to, state);
    },
    replace(to, state) {
        browserHistory.replace(to, state);
    },
    go(delta) {
        browserHistory.go(delta);
    },
    listen(listener) {
        let currentLocation = browserHistory.location;
        let pendingPopTimeoutId: number | null = null;

        const clearPendingPop = () => {
            if (pendingPopTimeoutId === null) return;
            window.clearTimeout(pendingPopTimeoutId);
            pendingPopTimeoutId = null;
        };

        const unlisten = browserHistory.listen((update: HistoryUpdate) => {
            const shouldDelayPop =
                update.action === "POP" &&
                shouldAnimatePathChange(currentLocation.pathname, update.location.pathname);

            if (!shouldDelayPop) {
                clearPendingPop();
                currentLocation = update.location;
                listener(update);
                return;
            }

            clearPendingPop();
            window.dispatchEvent(new CustomEvent<RouteTransitionDetail>("oc:route-pop-transition", {
                detail: {
                    to: `${update.location.pathname}${update.location.search}${update.location.hash}`,
                    tone: "archive",
                },
            }));

            pendingPopTimeoutId = window.setTimeout(() => {
                pendingPopTimeoutId = null;
                currentLocation = update.location;
                listener(update);
            }, ROUTE_TRANSITION_NAV_DELAY_MS);
        });

        return () => {
            clearPendingPop();
            unlisten();
        };
    },
};

function RouteTransitionOverlay({
    transition,
    onArriveEnd,
}: {
    transition: ActiveRouteTransition | null;
    onArriveEnd: () => void;
}) {
    if (!transition) return null;

    return (
        <div
            key={transition.key}
            className={[
                "route-transition-overlay",
                `route-transition-overlay--${transition.tone}`,
                `is-${transition.phase}`,
            ].filter(Boolean).join(" ")}
            aria-hidden="true"
            onAnimationEnd={(event) => {
                if (event.currentTarget !== event.target) return;
                if (transition.phase !== "arriving") return;
                onArriveEnd();
            }}
        >
            <div className="route-transition-overlay__texture" />
            <div className="route-transition-overlay__frame" />
        </div>
    );
}

function AppLayout() {
    const location = useLocation();
    const { pathname } = location;
    const navigate = useNavigate();
    const [activeTransition, setActiveTransition] = useState<ActiveRouteTransition | null>(null);
    const transitionTimeoutsRef = useRef<number[]>([]);
    const activeTransitionRef = useRef<ActiveRouteTransition | null>(null);
    const routeLocationRef = useRef(location);
    const pendingTraversalPathnameRef = useRef<string | null>(null);
    const isCombinationRoute = pathname === "/combination";
    const isBriefLoadingRoute = pathname === "/brief-loading" || isCombinationRoute;
    const isBriefOpeningRoute = pathname === "/brief-opening";
    const isBriefFlowRoute = isBriefLoadingRoute || isBriefOpeningRoute;
    const normalizedPathname = pathname.replace(/\/+$/, "") || "/";
    const isHomeRoute = normalizedPathname === "/";
    const isStoryRoute = normalizedPathname === "/story";
    const isAuRoute = normalizedPathname === "/au" || normalizedPathname.startsWith("/au/");
    const searchParams = new URLSearchParams(location.search);
    const focusIdeaId = searchParams.get("focusIdea")?.trim();
    const briefHub = focusIdeaId ? getBriefFocusHub(focusIdeaId) : undefined;
    const isFooterlessRoute =
        isHomeRoute ||
        normalizedPathname === "/ideas" ||
        normalizedPathname === "/marcus" ||
        normalizedPathname === "/william" ||
        isStoryRoute ||
        isAuRoute;

    useEffect(() => {
        routeLocationRef.current = location;
    }, [location]);

    useEffect(() => {
        activeTransitionRef.current = activeTransition;
    }, [activeTransition]);

    useLayoutEffect(() => {
        applyDocumentShellTheme();
    }, [pathname]);

    const setRouteTransition = useCallback((transition: ActiveRouteTransition | null) => {
        activeTransitionRef.current = transition;
        setActiveTransition(transition);
    }, []);

    useEffect(() => {
        if (!activeTransition) return;

        const fallbackTimeoutId = window.setTimeout(() => {
            setRouteTransition(null);
        }, ROUTE_TRANSITION_TOTAL_MS + 250);

        return () => {
            window.clearTimeout(fallbackTimeoutId);
        };
    }, [activeTransition, setRouteTransition]);

    useLayoutEffect(() => {
        if (pendingTraversalPathnameRef.current !== pathname) return;

        const targetPathname = pendingTraversalPathnameRef.current;
        pendingTraversalPathnameRef.current = null;
        const current = activeTransitionRef.current;
        setRouteTransition(current ? { ...current, to: targetPathname, phase: "arriving" } : current);

        transitionTimeoutsRef.current = [
            window.setTimeout(() => {
                setRouteTransition(null);
            }, ROUTE_TRANSITION_TOTAL_MS - ROUTE_TRANSITION_NAV_DELAY_MS),
        ];
    }, [pathname, setRouteTransition]);

    useEffect(() => {
        const clearTransitionTimeouts = () => {
            transitionTimeoutsRef.current.forEach((timeoutId) => window.clearTimeout(timeoutId));
            transitionTimeoutsRef.current = [];
        };

        const startLeavingTransition = ({ to, tone = "archive" }: RouteTransitionDetail) => {
            if (!to) return false;

            const targetUrl = new URL(to, window.location.origin);
            applyDocumentShellTheme();
            const currentLocation = routeLocationRef.current;
            if (
                targetUrl.pathname === currentLocation.pathname &&
                targetUrl.search === currentLocation.search &&
                targetUrl.hash === currentLocation.hash
            ) return false;

            clearTransitionTimeouts();

            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
                return false;
            }

            setRouteTransition({
                key: Date.now(),
                to,
                tone,
                phase: "leaving",
            });

            return true;
        };

        const handleRouteTransition = (event: Event) => {
            const { to, tone = "archive" } =
                (event as CustomEvent<RouteTransitionDetail>).detail ?? {};

            if (!to) return;

            if (!startLeavingTransition({ to, tone })) {
                navigate(to);
                return;
            }

            transitionTimeoutsRef.current = [
                window.setTimeout(() => {
                    navigate(to);
                    const current = activeTransitionRef.current;
                    setRouteTransition(current ? { ...current, phase: "arriving" } : current);
                }, ROUTE_TRANSITION_NAV_DELAY_MS),
                window.setTimeout(() => {
                    setRouteTransition(null);
                }, ROUTE_TRANSITION_TOTAL_MS),
            ];
        };

        const handlePopTransition = (event: Event) => {
            const { to, tone = "archive" } =
                (event as CustomEvent<RouteTransitionDetail>).detail ?? {};
            if (!startLeavingTransition({ to, tone })) return;
            pendingTraversalPathnameRef.current = normalizeTransitionPath(new URL(to, window.location.origin).pathname);
        };

        const handleTransitionLinkClick = (event: MouseEvent) => {
            if (event.defaultPrevented || event.button !== 0) return;
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

            const target = event.target;
            if (!(target instanceof Element)) return;

            const link = target.closest<HTMLAnchorElement>("a[href]");
            if (!link) return;
            if (link.target && link.target !== "_self") return;
            if (link.hasAttribute("download")) return;

            const url = new URL(link.href, window.location.origin);
            if (url.origin !== window.location.origin) return;
            if (!isTransitionPath(url.pathname)) return;
            if (
                url.pathname === routeLocationRef.current.pathname &&
                url.search === routeLocationRef.current.search &&
                url.hash === routeLocationRef.current.hash
            ) return;

            event.preventDefault();
            window.dispatchEvent(new CustomEvent<RouteTransitionDetail>("oc:route-transition", {
                detail: {
                    to: `${url.pathname}${url.search}${url.hash}`,
                    tone: "archive",
                },
            }));
        };

        window.addEventListener("oc:route-transition", handleRouteTransition);
        window.addEventListener("oc:route-pop-transition", handlePopTransition);
        document.addEventListener("click", handleTransitionLinkClick, true);
        return () => {
            window.removeEventListener("oc:route-transition", handleRouteTransition);
            window.removeEventListener("oc:route-pop-transition", handlePopTransition);
            document.removeEventListener("click", handleTransitionLinkClick, true);
            clearTransitionTimeouts();
        };
    }, [navigate, setRouteTransition]);

    return (
        <>
        <ScrollToTop />
        {(!isBriefFlowRoute || (isBriefOpeningRoute && briefHub)) && !isHomeRoute && !isAuRoute && (
            <UniversalTopBar titleDestination={briefHub} />
        )}
        <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/ideas" element={<MyCurrentIdeasPage />} />
            <Route path="/story" element={<TheirStory />} />
            <Route path="/au" element={<AuArchive />} />
            <Route path="/au/:slug" element={<AuArchive />} />
            <Route path="/brief-loading" element={<BriefLoadingPage />} />
            <Route
                path="/combination"
                element={<BriefLoadingPage key={searchParams.get("idea")} focusMode />}
            />
            <Route path="/brief-opening" element={<BriefOpeningPage />} />
            <Route path=":id" element={<BriefPage />} />
        </Routes>
        {!isBriefFlowRoute && !isFooterlessRoute && <Footer />}
        <DesktopChibi />
        <RouteTransitionOverlay
            transition={activeTransition}
            onArriveEnd={() => setRouteTransition(null)}
        />
        </>
    );
}

export default function AppRouter() {
    return (
        <HistoryRouter history={transitionHistory}>
        <LanguageProvider>
        <AppLayout />
        </LanguageProvider>
        </HistoryRouter>
    );
}
