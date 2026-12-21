import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Search, ArrowLeft, AlertTriangle } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { NewGuideLink, ReadMeActions } from "@/components/profile/ProfileReadMe";
import guide from "@/lib/readMeContent.json";

export default function ReadMe() {
  const [search, setSearch] = useState("");
  const q = search.trim().toLowerCase();
  const modules = guide.modules.filter((m) => !q || JSON.stringify(m).toLowerCase().includes(q));
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container max-w-5xl px-4 py-8 sm:py-12">
        <Button asChild variant="ghost" className="mb-5 min-h-11"><Link to="/profile?tab=readme"><ArrowLeft className="mr-2 h-4 w-4" />Back to Profile</Link></Button>
        <div className="mb-6"><NewGuideLink /></div>
        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Original baseline guide</p>
        <div className="grid gap-6 md:grid-cols-[1fr_320px]">
          <div className="min-w-0"><p className="mb-3 flex items-center gap-2 text-sm font-semibold text-primary"><BookOpen className="h-4 w-4" />THE iBloov GUIDE</p><h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Read Me</h1><p className="mt-4 text-muted-foreground">{guide.summary}</p><p className="mt-3 text-sm font-semibold">84 user stories · 14 modules · 5 user journeys</p><p className="mt-2 text-xs text-muted-foreground">Source-reviewed edition · {guide.version}</p></div>
          <div className="rounded-2xl border border-border bg-card p-4"><ReadMeActions /><p className="mt-3 text-xs leading-relaxed text-muted-foreground">Google Doc recipients may need the owner's permission. Email opens a draft, not an automatic send.</p></div>
        </div>
        <div className="my-7 flex gap-3 rounded-2xl border border-amber-500/25 bg-amber-500/10 p-4"><AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" /><p className="text-sm leading-relaxed">This baseline describes the app as first reviewed. Ticket checkout, payouts, PIN entry and bank details are now disabled in this preview; no payment is taken and there is no holding, refund or payout service.</p></div>
        <section aria-labelledby="journeys-title" className="mb-8"><h2 id="journeys-title" className="mb-4 text-xl font-bold">End-to-end user journeys</h2><div className="space-y-3">{guide.journeys.map((journey) => <p key={journey} className="rounded-xl bg-secondary/50 p-4 text-sm leading-relaxed">{journey}</p>)}</div></section>
        <div className="relative mb-5"><Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Search user stories and features" placeholder="Search stories, features or a module…" value={search} onChange={(e) => setSearch(e.target.value)} className="h-12 rounded-xl pl-10" /></div>
        <p className="mb-4 text-sm text-muted-foreground" aria-live="polite">{modules.length} feature modules</p>
        <section aria-label="Feature modules" className="space-y-3">
          {modules.map((m) => <details key={m.title} className="group rounded-2xl border border-border bg-card"><summary className="min-h-14 cursor-pointer rounded-2xl p-4 font-bold marker:text-primary sm:p-5">{m.title}<span className="mt-1 block pl-4 text-xs font-normal text-muted-foreground">{m.audience} · {m.items.length} stories</span></summary><div className="space-y-4 px-4 pb-5 sm:px-5"><p className="break-words text-xs text-primary">Where: {m.route}</p><p className="rounded-xl bg-amber-500/10 p-3 text-sm leading-relaxed">{m.note}</p>{m.items.map((item) => <article key={item.id} className="border-t border-border pt-4"><p className="mb-1 text-xs font-semibold text-primary">{item.id}</p><h3 className="text-sm font-semibold leading-relaxed">{item.story}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground"><span className="font-medium text-foreground">Function: </span>{item.function}</p></article>)}</div></details>)}
          {modules.length === 0 && <p className="rounded-xl border border-dashed border-border p-6 text-center text-muted-foreground">No matching modules. Try a different search.</p>}
        </section>
        <section aria-labelledby="readiness-title" className="mt-10"><h2 id="readiness-title" className="mb-4 text-xl font-bold">Readiness & integration checklist</h2><ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-muted-foreground">{guide.readiness.map((note) => <li key={note}>{note}</li>)}</ol></section>
      </main>
      <Footer />
    </div>
  );
}
