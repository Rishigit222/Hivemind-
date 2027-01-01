import GuestButton from "@/components/auth/guest-button";
import LandingShell from "@/components/landing/landing-shell";
import styles from "@/components/landing/skyline.module.css";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const steps = [
  { number: "01", title: "Read the field.", description: "Study a shared game scenario. Recognize the objectives, threats and opportunities before committing to a call.", symbol: "scan" },
  { number: "02", title: "Trust your instinct.", description: "Make your own macro decision without seeing your duo partner’s answer. Every perspective matters.", symbol: "route" },
  { number: "03", title: "Find your alignment.", description: "Reveal decisions together, understand the reasoning behind them and learn where your strategies differ.", symbol: "align" },
] as const;

function StepIcon({ symbol }: { symbol: (typeof steps)[number]["symbol"] }) {
  return (
    <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {symbol === "scan" ? <><path d="M4 11V4h7m10 0h7v7m0 10v7h-7m-10 0H4v-7"/><circle cx="16" cy="16" r="7"/><circle cx="16" cy="16" r="2"/></> : symbol === "route" ? <><circle cx="7" cy="25" r="3"/><path d="M10 25c10 0 1-17 13-17m-5-5 5 5-5 5"/><path d="M13 17h5" strokeDasharray="1 3"/></> : <><circle cx="10" cy="16" r="6"/><circle cx="22" cy="16" r="6"/><path d="m13 16 2 2 4-5"/></>}
    </svg>
  );
}

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <LandingShell>
      <section id="get-started" className={styles.hero} aria-labelledby="hero-heading">
        <div className={styles.heroContent}>
          <div className={styles.eyebrow}><span /> COLLECTIVE INTELLIGENCE / LEAGUE OF LEGENDS</div>
          <h1 id="hero-heading">Think independently.<br/><em>Win together.</em></h1>
          <p className={styles.heroDescription}>Two minds. One battlefield. Train your League of Legends macro, understand your duo and turn independent decisions into a shared strategy.</p>
          <div className={styles.guestSlot}>
            <GuestButton userId={user?.id ?? null} />
          </div>
          <p className={styles.microcopy}>No password. No noise. Just better decisions.</p>
        </div>
        {/* Decorative strategy diagram, not live match telemetry. */}
        <figure className={styles.convergence} aria-label="Two independent strategic decisions converge into one shared call.">
          <div className={styles.routeLabels} aria-hidden="true">
            <span><i /> PERSPECTIVE A</span>
            <span><i /> PERSPECTIVE B</span>
          </div>
          <svg className={styles.routeDiagram} viewBox="0 0 520 108" fill="none" aria-hidden="true">
            <path className={styles.routeGlow} d="M56 17 C140 17 171 83 260 83 M464 17 C380 17 349 83 260 83" />
            <path className={styles.routeTrack} d="M56 17 C140 17 171 83 260 83 M464 17 C380 17 349 83 260 83" />
            <path className={styles.routeMotion} d="M56 17 C140 17 171 83 260 83 M464 17 C380 17 349 83 260 83" />
            <circle className={styles.routeNode} cx="56" cy="17" r="8" />
            <circle className={styles.routeNode} cx="464" cy="17" r="8" />
            <circle className={styles.targetRing} cx="260" cy="83" r="20" />
            <path className={styles.routeTarget} d="M260 72 270 78v11l-10 6-10-6V78Z" />
            <circle className={styles.routeCore} cx="260" cy="83" r="3" />
          </svg>
          <figcaption className={styles.sharedObjective}>ONE SHARED OBJECTIVE</figcaption>
        </figure>
        <div className={styles.fieldTag} aria-hidden="true"><span className={styles.fieldMark}>✧</span><span>FIELD NOTES <small>01 / THE CONVERGENCE</small></span></div>
        <a className={styles.explore} href="#experience">Discover Hivemind <span aria-hidden="true">↓</span></a>
        <div className={styles.fieldTagRight} aria-hidden="true">TWO PERSPECTIVES<br/><strong>ONE SHARED FIELD.</strong></div>
      </section>

      <section id="experience" className={styles.experience} aria-labelledby="experience-heading">
        <div className={styles.sectionInner}>
          <div className={styles.sectionIntro}>
            <div>
              <p className={styles.kicker}>THE HIVEMIND EXPERIENCE / 01</p>
              <h2 id="experience-heading">One map.<br/><em>Two perspectives.</em></h2>
            </div>
            <p>Winning a fight is one thing. Knowing when to take it is another. Hivemind is designed to make the thinking behind your team’s decisions visible.</p>
          </div>
          <div className={styles.steps} id="how-it-works">
            {steps.map((step) => (
              <article key={step.number} className={styles.stepCard}>
                <div className={styles.stepTop}>
                  <span className={styles.stepIcon}><StepIcon symbol={step.symbol}/></span>
                  <span className={styles.stepNumber}>/ {step.number}</span>
                </div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.closing} aria-labelledby="closing-heading">
        <div className={styles.closingOrb} aria-hidden="true" />
        <p className={styles.kicker}>THE NEXT MOVE IS YOURS</p>
        <h2 id="closing-heading">Great teams <em>think together.</em></h2>
        <p>Start with a guest identity. The room, blind decision and comparison experience is in development.</p>
        <a href="#get-started" className={styles.navCta}>Explore the experience <span aria-hidden="true">↗</span></a>
      </section>

      <footer className={styles.footer}>
        <span className={styles.footerBrand}>hivemind.</span>
        <span>Built for Cloud9 × JetBrains · Sky&apos;s The Limit 2026</span>
        <span>© 2027 Hivemind</span>
      </footer>
    </LandingShell>
  );
}
