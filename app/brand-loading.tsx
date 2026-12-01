'use client';
import {useEffect, useRef, useState, useSyncExternalStore} from 'react';
import {createPortal} from 'react-dom';
import {getPendingRequests, getServerPendingRequests, subscribePendingRequests} from '@/lib/loading-state';

// Owner 01.12.2026: comet arc around the M (steady, compositor-only rotation), then a check,
// then the page comes in with a quick un-blur. Calm mode (reduced motion / "עצירת אנימציות"): static, instant.
function LoaderSymbol() {
    return <div className="brand-loading-symbol ml-loader-symbol" aria-hidden="true">
        <div className="ml-comet"/>
        <svg className="ml-ring-full" viewBox="0 0 100 100"><defs>
            <linearGradient id="ml-ring-g" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#1de4d8"/><stop offset="1" stopColor="#5b7cf0"/></linearGradient>
            <linearGradient id="ml-check-g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#1de4d8"/><stop offset="1" stopColor="#5b7cf0"/></linearGradient>
        </defs><circle cx="50" cy="50" r="48"/></svg>
        <img className="ml-m" src="/brand/loader-m.png" width="449" height="449" alt=""/>
        <svg className="ml-check" viewBox="0 0 48 48"><path d="M10 25 L20 35 L38 14"/></svg>
    </div>;
}

const calm = () => document.documentElement.classList.contains('a11y-still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Plays the finish (ring closes, M becomes a check, veil dissolves, page enters) on a detached copy,
// so it also runs when Next swaps the route loading fallback for the page in one commit.
function playLoaderExit(symbolHtml: string) {
    if (!symbolHtml || calm()) return;
    requestAnimationFrame(() => {
        if (document.querySelector('.ml-loader-live')) return; // another loading screen took over
        const veil = document.createElement('div');
        veil.className = 'ml-loader ml-loader-exit is-done';
        veil.setAttribute('aria-hidden', 'true');
        veil.innerHTML = symbolHtml;
        document.body.appendChild(veil);
        const root = document.documentElement;
        window.setTimeout(() => {
            veil.classList.add('is-leaving');
            root.classList.add('ml-page-entering');
        }, 540);
        window.setTimeout(() => { veil.remove(); root.classList.remove('ml-page-entering'); }, 1000);
    });
}

export function BrandLoadingScreen() {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const shownAt = performance.now();
        const symbolHtml = ref.current?.innerHTML ?? '';
        return () => { if (performance.now() - shownAt > 200) playLoaderExit(symbolHtml); };
    }, []);
    return <div ref={ref} className="brand-loading-screen ml-loader ml-loader-live" dir="rtl" role="status" aria-label="טעינה" aria-live="polite" aria-atomic="true">
        <LoaderSymbol/>
    </div>;
}

export default function BrandLoading() {
    const pending = useSyncExternalStore(subscribePendingRequests, getPendingRequests, getServerPendingRequests);
    const active = pending > 0;
    const [visible, setVisible] = useState(false);
    useEffect(() => {
        if (!active) { setVisible(false); return; }
        // No minimum duration or artificial delay to the underlying operation.
        const timer = window.setTimeout(() => setVisible(true), 450);
        return () => window.clearTimeout(timer);
    }, [active]);
    return active && visible ? createPortal(<BrandLoadingScreen/>, document.body) : null;
}
