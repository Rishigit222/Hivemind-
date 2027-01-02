import Link from "next/link";
import LandingShell from "@/components/landing/landing-shell";
import styles from "@/components/landing/skyline.module.css";
import home from "@/components/landing/marketing.module.css";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = {
  title: "Hivemind — Think independently. Win together.",
  description: "A League of Legends duo training workspace for independent macro decisions and shared strategic understanding.",
};

const steps = [
  { number: "01", title: "Read the field.", description: "Start with a shared game scenario. Identify the objectives, threats and opportunities." },
  { number: "02", title: "Make your own call.", description: "Choose your action and explain your reasoning independently, before seeing your teammate's decision." },
  { number: "03", title: "Find your alignment.", description: "Compare both perspectives after the reveal and learn where your strategies converge or differ." },
];

function FieldPreview() {
  return (
    <div className={home.preview}>
      <div className={home.previewTop}>
        <span><i /> STRATEGY WORKSPACE</span>
        <span className={home.demoTag}>Illustrative preview</span>
      </div>
      <div className={home.previewBody}>
        <div className={home.mapPanel}>
          <div className={home.mapHeading}><span>THE NEXT CALL</span><span>Scenario 01</span></div>
          <svg className={home.map} viewBox="0 0 480 300" role="img" aria-label="Illustrative tactical field with two player paths converging near a shared river objective">
            <defs>
              <pattern id="hm-field-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="currentColor" strokeOpacity=".09"/></pattern>
            </defs>
            <rect width="480" height="300" rx="16" fill="currentColor" fillOpacity=".06"/>
            <rect width="480" height="300" rx="16" fill="url(#hm-field-grid)"/>
            <path d="M124 -15 Q116 72 211 135T341 315" fill="none" stroke="#659fbd" strokeOpacity=".24" strokeWidth="50"/>
            <path d="M124 -15 Q116 72 211 135T341 315" fill="none" stroke="#8cbed7" strokeOpacity=".65" strokeWidth="2"/>
            <g fill="none" stroke="currentColor" strokeOpacity=".21" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round"><path d="M45 251 V47 H431"/><path d="M45 251 H431 V47"/><path d="M45 251 431 47"/></g>
            <g fill="currentColor" fillOpacity=".26"><circle cx="45" cy="251" r="13"/><circle cx="431" cy="47" r="13"/><circle cx="45" cy="150" r="6"/><circle cx="180" cy="47" r="6"/><circle cx="310" cy="251" r="6"/><circle cx="431" cy="155" r="6"/></g>
            <path d="M92 215 Q155 174 246 151" fill="none" stroke="#4b9ad0" strokeWidth="3" strokeDasharray="6 7" strokeLinecap="round"/>
            <path d="M377 96 Q330 132 246 151" fill="none" stroke="#b18e52" strokeWidth="3" strokeDasharray="6 7" strokeLinecap="round"/>
            <circle cx="246" cy="151" r="30" fill="#6da8c6" fillOpacity=".13" stroke="currentColor" strokeOpacity=".5" strokeDasharray="3 5"/>
            <path d="M246 137 260 145v13l-14 8-14-8v-13Z" fill="#7cb6d8" stroke="currentColor" strokeWidth="1.5"/>
            <circle cx="92" cy="215" r="16" fill="#236fa4"/><circle cx="377" cy="96" r="16" fill="#986f31"/>
            <g fill="#fff" fontSize="13" fontWeight="700" textAnchor="middle"><text x="92" y="220">A</text><text x="377" y="101">B</text></g>
            <text x="246" y="197" textAnchor="middle" fill="currentColor" fontSize="10" fontWeight="700" letterSpacing="1.2">SHARED OBJECTIVE</text>
          </svg>
          <p className={home.mapQuestion}>The river objective is contested. What is your next move?</p>
        </div>
        <div className={home.sidePanel}>
          <div className={home.playerCard}><div><span className={home.playerA}>A</span><strong>Player A</strong></div><span>Independent call</span></div>
          <div className={home.playerCard}><div><span className={home.playerB}>B</span><strong>Player B</strong></div><span>Independent call</span></div>
          <div className={home.revealCard}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="22" height="22" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" strokeLinecap="round"/></svg>
            <strong>Reveal together.</strong><p>Both decisions stay independent until both players submit.</p>
          </div>
        </div>
      </div>
      <div className={home.previewBottom}><span><i /> TWO PERSPECTIVES</span><span>ONE SHARED FIELD</span></div>
    </div>
  );
}

export default async function Home() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <LandingShell signedIn={Boolean(user)}>
      <section id="get-started" className={`${styles.hero} ${home.hero}`} aria-labelledby="hero-heading">
        <div className={home.heroInner}>
          <div className={styles.eyebrow}><span /> LEAGUE OF LEGENDS / DUO INTELLIGENCE</div>
          <h1 id="hero-heading">Think independently.<br/><em>Win together.</em></h1>
          <p className={home.lead}>Two minds. One battlefield. Turn individual macro decisions into a shared strategy.</p>
          <div className={home.actions}>
            <a className={`${styles.outlineCta} ${home.secondary}`} href="#how-it-works">How it works <span aria-hidden="true">↓</span></a>
          </div>
        </div>
        <div className={home.heroFoot}><span>FIELD NOTES / 01</span><a href="#experience">Explore the experience <span aria-hidden="true">↓</span></a><span>TWO MINDS / ONE CALL</span></div>
      </section>

      <section id="experience" className={`${styles.experience} ${home.experience}`} aria-labelledby="experience-heading">
        <div className={styles.sectionInner}>
          <div className={`${styles.sectionIntro} ${home.sectionIntro}`}>
            <div><p className={styles.kicker}>THE EXPERIENCE / 01</p><h2 id="experience-heading">One map.<br/><em>Two perspectives.</em></h2></div>
            <p>Good teams don&apos;t just share information. They learn how each other thinks. Hivemind is built around independent decisions, honest comparison and better strategic alignment.</p>
          </div>
          <FieldPreview />
          <p className={home.previewNote}>Concept preview of the planned decision flow. Live rooms are available; shared screenshot rounds and comparison are still in development.</p>
        </div>
      </section>

      <section id="how-it-works" className={`${styles.experience} ${home.how}`} aria-labelledby="how-heading">
        <div className={styles.sectionInner}>
          <div className={`${styles.sectionIntro} ${home.sectionIntro}`}>
            <div><p className={styles.kicker}>THE METHOD / 02</p><h2 id="how-heading">From instinct<br/><em>to alignment.</em></h2></div>
            <p>A repeatable training loop for duo partners who want to improve their decisions rather than memorize someone else&apos;s answer.</p>
          </div>
          <div className={styles.steps}>
            {steps.map(step => <article key={step.number} className={`${styles.stepCard} ${home.step}`}><span className={home.stepIndex}>{step.number}</span><h3>{step.title}</h3><p>{step.description}</p></article>)}
          </div>
        </div>
      </section>

      <section className={`${styles.closing} ${home.closing}`} aria-labelledby="closing-heading">
        <div className={styles.closingOrb} aria-hidden="true"/>
        <p className={styles.kicker}>THE NEXT MOVE IS YOURS</p>
        <h2 id="closing-heading">Great teams <em>think together.</em></h2>
        <p>Build a shared strategy through independent decisions and honest comparison.</p>
      </section>

      <footer className={styles.footer}>
        <Link href="/" className={styles.footerBrand}>hivemind.</Link>
        <span>Built for Cloud9 × JetBrains · Sky&apos;s The Limit 2026</span>
        <span>© 2027 Hivemind</span>
      </footer>
    </LandingShell>
  );
}
