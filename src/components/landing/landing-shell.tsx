"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore, type ReactNode } from "react";
import styles from "./skyline.module.css";

type Theme = "day" | "night";
const KEY = "hivemind-theme";
const EVENT = "hivemind:theme-change";
let fallback: Theme = "day";

function getTheme(): Theme {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === "day" || value === "night" ? value : fallback;
  } catch {
    return fallback;
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function serverTheme(): Theme {
  return "day";
}

function changeTheme(theme: Theme) {
  fallback = theme;
  try {
    window.localStorage.setItem(KEY, theme);
  } catch {
    // The switch still works for this visit if storage is unavailable.
  }
  window.dispatchEvent(new Event(EVENT));
}

export default function LandingShell({ children, signedIn = false, workspace = false }: { children: ReactNode; signedIn?: boolean; workspace?: boolean }) {
  const theme = useSyncExternalStore(subscribe, getTheme, serverTheme);
  const night = theme === "night";

  return (
    <main id="top" className={styles.shell} data-theme={theme}>
      {/* One fixed world, behind every section and both themes. */}
      <div className={styles.scenery} aria-hidden="true">
        <Image
          src="/images/hivemind-valley.webp"
          alt=""
          fill
          sizes="100vw"
          loading="eager"
          fetchPriority="high"
          unoptimized
          className={styles.landscape}
        />
        <div className={styles.atmosphere} />
        <div className={styles.moonlight} />
        <div className={styles.stars} />
        <div className={styles.moon} />
      </div>
      <header className={`${styles.header} ${workspace ? styles.workspaceHeader : ""}`}>
        <nav className={styles.nav} aria-label="Main navigation">
          <Link className={styles.brand} href="/" aria-label="Hivemind home">
            <svg width="36" height="36" viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <path d="M20 2.5 35 11v18l-15 8.5L5 29V11L20 2.5Z" stroke="currentColor" strokeWidth="1.7" />
              <path d="M10 11v7l10 9 10-9v-7M20 27v6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="10" cy="11" r="2.6" fill="currentColor" />
              <circle cx="30" cy="11" r="2.6" fill="currentColor" />
              <circle cx="20" cy="27" r="3.2" fill="currentColor" />
            </svg>
            <span>hivemind<span className={styles.brandDot}>.</span></span>
          </Link>
          <div className={styles.navLinks}>
            {workspace ? <>
              <Link href="/">Home</Link>
              <Link href="/duo">Duo rooms</Link>
            </> : <>
              <a href="#experience">Experience</a>
              <a href="#how-it-works">How it works</a>
            </>}
          </div>
          <div className={styles.navActions}>
            <button
              type="button"
              className={styles.themeToggle}
              aria-label={night ? "Switch to day mode" : "Switch to night mode"}
              aria-pressed={night}
              onClick={() => changeTheme(night ? "day" : "night")}
            >
              <span className={styles.sunIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19" />
                </svg>
              </span>
              <span className={styles.moonIcon} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.6 15.3A9 9 0 0 1 8.7 3.4a9 9 0 1 0 11.9 11.9Z" />
                </svg>
              </span>
            </button>
            <Link className={styles.navSignIn} href={signedIn ? "/auth" : "/auth?mode=signin"}>{signedIn ? "Account" : "Sign in"}</Link>
            <Link className={styles.navCta} href={signedIn ? "/duo" : "/auth"}>{signedIn ? "Workspace" : "Get started"} <span aria-hidden="true">↗</span></Link>
          </div>
        </nav>
      </header>
      {children}
    </main>
  );
}
