import { useParams, Link } from "react-router-dom";
import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { BadgeCheck, MapPin, Calendar, Clock,  ArrowLeft, Share2, Heart, Check, Music, Loader2, Globe, Lock, EyeOff, FlaskConical, Handshake, Heart as HeartIcon, Copy, ExternalLink, Mail } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CheckoutModal from "@/components/CheckoutModal";
import RsvpDialog from "@/components/RsvpDialog";
import { allEvents } from "@/data/events";
import { useDbEvent } from "@/hooks/useDbEvents";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { parseVideoUrl } from "@/lib/videoEmbed";
import { canShowLocation } from "@/lib/locationReveal";
import { EventSchema } from "@/world/EventSchema";
import { publicEndDate } from "@/world/EventPublic";

const isUuid = (str: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

const EventDetail = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const { toast } = useToast();
  const isDbId = id ? isUuid(id) : false;
  const { data: dbEvent, isLoading } = useDbEvent(isDbId ? id! : "");

  const event: any = useMemo(() => {
    if (isDbId) return dbEvent || null;
    return allEvents.find((e) => e.id === Number(id)) || null;
  }, [id, isDbId, dbEvent]);

  const [selectedTicket, setSelectedTicket] = useState(0);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [rsvpOpen, setRsvpOpen] = useState(false);
  const scope = user?.id ?? "visitor";
  const saveKey = "ibloov.legacy.saved." + scope + "." + id;
  const [savedKey, setSavedKey] = useState("");
  useEffect(() => {
    const read = () => {
      try { setSavedKey(localStorage.getItem(saveKey) === "1" ? saveKey : ""); }
      catch { setSavedKey(""); }
    };
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [saveKey]);
  const saved = savedKey === saveKey;
  const toggleSaved = () => {
    try {
      if (saved) localStorage.removeItem(saveKey);
      else localStorage.setItem(saveKey, "1");
      setSavedKey(saved ? "" : saveKey);
      toast({ title: saved ? "Removed from saved events" : "Saved on this device", description: saved ? undefined : "Find this under Saved on the events page." });
    } catch { toast({ title: "Could not save on this device", variant: "destructive" }); }
  };

  const [access, setAccess] = useState<{key: string; ticket: boolean; rsvp: string | null} | null>(null);
  const hasTicket = access?.key === saveKey && access.ticket;
  const rsvpStatus = access?.key === saveKey ? access.rsvp : null;
  const hasRsvp = rsvpStatus !== null;
  const isGoing = rsvpStatus === "going";
  const [sponsorOpen, setSponsorOpen] = useState(false);
  const [sponsorMessage, setSponsorMessage] = useState("");

  useEffect(() => {
    if (!user || !isDbId) return;
    let active = true;
    (async () => {
      const [{ data: tix }, { data: rsvp }] = await Promise.all([
        supabase.from("ticket_purchases").select("id").eq("event_id", id!).eq("buyer_user_id", user.id).limit(1),
        supabase.from("rsvps").select("id, status").eq("event_id", id!).eq("user_id", user.id).limit(1),
      ]);
      if (active) setAccess({ key: saveKey, ticket: (tix?.length || 0) > 0, rsvp: rsvp?.[0]?.status ?? null });
    })();
    return () => { active = false; };
  }, [user, id, isDbId, saveKey]);

  if (isLoading && isDbId) {
    return <div className="min-h-screen bg-background"><Navbar /><div className="flex items-center justify-center py-32"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div><Footer /></div>;
  }

  if (!event) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container px-4 py-20 text-center">
          <h1 className="text-2xl font-bold mb-4">Event not found</h1>
          <Button asChild className="rounded-full"><Link to="/events">Browse Events</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  // Location reveal logic (only for DB events)
  const eventDate = event.date_iso ? new Date(event.date_iso) : null;
  const reveal: string = event.location_reveal || "always";
  const hoursToEvent = eventDate ? (eventDate.getTime() - Date.now()) / 3600000 : 0;
  const isHost = user && event.host_id && user.id === event.host_id;
  // Display rule only: this page hides the venue; it is not a backend secrecy guarantee.
  const showLocation = canShowLocation({
    isDbEvent: isDbId, isHost: !!isHost, reveal, rsvpStatus, hoursToEvent,
    revealHoursBefore: event.reveal_hours_before,
  });

  const isOnline = event.event_format === "online";
  const isHybrid = event.event_format === "hybrid";
  const isTestRun = typeof event.title === "string" && /^\[Test Run\]/i.test(event.title);
  const cleanTitle = isTestRun ? event.title.replace(/^\[Test Run\]\s*/i, "") : event.title;
  const publicListing = !isDbId || event.visibility === "public";
  const endsAt = publicEndDate(event.date_iso, event.end_date);
  const shareUrl = window.location.origin + window.location.pathname;
  const copyShare = async () => {
    if (!publicListing) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast({ title: "Event link copied" });
    } catch {
      window.prompt("Copy the public event link", shareUrl);
    }
  };
  const share = async () => {
    if (!publicListing) return;
    if (navigator.share) {
      try { await navigator.share({ title: cleanTitle, url: shareUrl }); return; }
      catch (error) { if (error instanceof Error && error.name === "AbortError") return; }
    }
    await copyShare();
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      {isDbId && id && publicListing && !isTestRun && <EventSchema event={event} id={id} />}

      <section className="relative h-[300px] md:h-[420px] overflow-hidden">
        <img src={event.image} alt={event.title} className="w-full h-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/40 to-transparent" />
        <div className="absolute top-4 left-4 md:top-6 md:left-8">
          <Button variant="secondary" size="sm" className="rounded-full gap-2 shadow-lg" asChild>
            <Link to="/events"><ArrowLeft className="w-4 h-4" /> Back</Link>
          </Button>
        </div>
        {publicListing && <div className="absolute top-4 right-4 md:top-6 md:right-8 flex gap-2">
          <Button variant="secondary" size="icon" className="rounded-full shadow-lg h-11 w-11" aria-label={saved ? "Remove saved event" : "Save event"} aria-pressed={saved} onClick={toggleSaved}>
            <Heart className={saved ? "w-5 h-5 fill-rose-500 text-rose-500" : "w-5 h-5"} />
          </Button>
          <Button variant="secondary" size="icon" aria-label="Share event" onClick={share} className="rounded-full shadow-lg h-11 w-11">
            <Share2 className="w-5 h-5" />
          </Button>
        </div>}
      </section>

      <section className="container px-4 md:px-8 -mt-16 relative z-10 pb-16">
        <div className="grid lg:grid-cols-3 gap-8">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="lg:col-span-2 space-y-6">
            {isTestRun && (
              <div className="rounded-2xl border-2 border-amber-500/40 bg-gradient-to-br from-amber-500/15 via-amber-500/5 to-background p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                    <FlaskConical className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-extrabold tracking-wider text-amber-600 uppercase">Test Run · Public Notice</p>
                    <p className="text-sm font-bold mt-0.5">This event is being validated by the host.</p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                      Interest only: RSVP to tell the host you'd come. No payment is taken, no ticket is issued and nothing is guaranteed, including that the event will happen.
                    </p>
                  </div>
                  {publicListing && <Button size="sm" variant="outline" className="rounded-xl shrink-0 hidden sm:inline-flex" onClick={copyShare}>
                    <Copy className="h-3.5 w-3.5 mr-1" /> Copy link
                  </Button>}
                </div>
              </div>
            )}

            <div className="bg-card rounded-2xl border border-border p-6 md:p-8 shadow-sm">
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-primary/10 text-primary">{event.category}</span>
                {isTestRun && <span className="text-xs font-semibold px-3 py-1 rounded-full bg-amber-500/15 text-amber-700 flex items-center gap-1"><FlaskConical className="w-3 h-3" /> Test Run</span>}
                {event.open_to_sponsorship && <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 flex items-center gap-1"><Handshake className="w-3 h-3" /> Open to sponsorship</span>}
                {isOnline && <span className="text-xs font-semibold px-3 py-1 rounded-full bg-accent/10 text-accent flex items-center gap-1"><Globe className="w-3 h-3" /> Online</span>}
                {isHybrid && <span className="text-xs font-semibold px-3 py-1 rounded-full bg-accent/10 text-accent flex items-center gap-1"><Globe className="w-3 h-3" /> Hybrid</span>}
                {event.visibility === "private" && <span className="text-xs font-semibold px-3 py-1 rounded-full bg-secondary text-foreground flex items-center gap-1"><Lock className="w-3 h-3" /> Private</span>}
                {event.verified && <span className="text-xs font-semibold px-3 py-1 rounded-full bg-accent/10 text-accent flex items-center gap-1"><BadgeCheck className="w-3 h-3" /> Verified</span>}
              </div>

              <h1 className="text-2xl md:text-3xl font-extrabold mb-2">{cleanTitle}</h1>
              <p className="text-sm text-muted-foreground mb-6">by <span className="font-semibold text-foreground">{event.organizer}</span></p>

              <div className="grid sm:grid-cols-2 gap-4 mb-8">
                <div className="flex items-start gap-3 p-4 rounded-xl bg-secondary/50">
                  <Calendar className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold">{event.fullDate}</p>
                    <p className="text-xs text-muted-foreground">{event.time}</p>
                    {endsAt && <p className="text-xs text-muted-foreground">Ends <time dateTime={endsAt}>{new Date(endsAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}</time></p>}
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 rounded-xl bg-secondary/50">
                  {isOnline ? <Globe className="w-5 h-5 text-primary mt-0.5 shrink-0" /> : <MapPin className="w-5 h-5 text-primary mt-0.5 shrink-0" />}
                  <div className="min-w-0">
                    {showLocation ? (
                      <>
                        <p className="text-sm font-semibold truncate">{isOnline ? "Online event" : event.venue}</p>
                        <p className="text-xs text-muted-foreground truncate">{isOnline ? "Stream link shared with attendees" : event.location}</p>
                      </>
                    ) : (
                      <>
                        <p className="text-sm font-semibold flex items-center gap-1.5"><EyeOff className="w-3.5 h-3.5" /> Location not shown yet</p>
                        <p className="text-xs text-muted-foreground">
                          {reveal === "on_rsvp" ? "Shown on this page once you RSVP as going" : `Shown on this page ${event.reveal_hours_before}h before start`}
                        </p>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-3 p-4 rounded-xl bg-secondary/50">
                  <Clock className="w-5 h-5 text-primary mt-0.5 shrink-0" />
                  <div><p className="text-sm font-semibold">Starts at {event.time}</p><p className="text-xs text-muted-foreground">Doors 30 mins early</p></div>
                </div>
              </div>

              <h2 className="text-lg font-bold mb-3">About this event</h2>
              <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">{event.description}</p>

              {(event as any).video_url && (() => {
                const parsed = parseVideoUrl((event as any).video_url);
                if (!parsed) return null;
                return (
                  <div className="mt-5">
                    <h3 className="text-sm font-bold mb-2">Watch</h3>
                    {parsed.canEmbed && parsed.embedUrl ? (
                      <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-border bg-black">
                        <iframe
                          src={parsed.embedUrl}
                          title="Event video"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="absolute inset-0 w-full h-full"
                        />
                      </div>
                    ) : (
                      <a href={parsed.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary/10 border border-primary/30 text-sm font-bold text-primary hover:bg-primary/15">
                        <Globe className="w-4 h-4" /> Watch on {parsed.label}
                      </a>
                    )}
                  </div>
                );
              })()}

              {showLocation && isOnline && event.online_url && (hasTicket || isGoing || isHost) && (
                <a href={event.online_url} target="_blank" rel="noopener noreferrer"
                  className="mt-5 block p-4 rounded-xl bg-primary/10 border border-primary/30 text-center text-sm font-bold text-primary">
                  <Globe className="inline w-4 h-4 mr-1.5" /> Join Live Stream
                </a>
              )}
            </div>

            {event.performers?.length > 0 && (
              <div className="bg-card rounded-2xl border border-border p-6 md:p-8 shadow-sm">
                <div className="flex items-center gap-2 mb-5"><Music className="w-5 h-5 text-primary" /><h2 className="text-lg font-bold">Lineup</h2></div>
                <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {event.performers.map((p: any) => (
                    <div key={p.name} className="flex items-center gap-3 p-4 rounded-xl bg-secondary/50 border border-border">
                      <Avatar className="h-12 w-12"><AvatarImage src={p.avatar} /><AvatarFallback className="text-xs font-bold">{p.name.split(" ").map((n: string) => n[0]).join("")}</AvatarFallback></Avatar>
                      <div><p className="text-sm font-bold">{p.name}</p><p className="text-xs text-muted-foreground">{p.role}</p></div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(event.donate_flexit_url || event.donate_flexit_qr_url) && (
              <div className="bg-card rounded-2xl border border-border p-6 md:p-8 shadow-sm">
                <div className="flex items-center gap-2 mb-1">
                  <HeartIcon className="w-5 h-5 text-rose-500 fill-rose-500/30" aria-hidden="true" />
                  <h2 className="text-lg font-bold">Support this event</h2>
                </div>
                <p className="text-xs text-muted-foreground mb-4">An optional external link added by the host.</p>
                <div className="flex flex-col sm:flex-row gap-4 items-start">
                  {event.donate_flexit_qr_url && (
                    <img
                      src={event.donate_flexit_qr_url}
                      alt={`Scan this QR code to donate to ${cleanTitle} via iBloov FlexIt`}
                      className="w-32 h-32 rounded-xl object-cover border border-border bg-white"
                    />
                  )}
                  <div className="flex-1 w-full space-y-2">
                    {event.donate_flexit_url && (
                      <a
                        href={event.donate_flexit_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Donate to ${cleanTitle} via iBloov FlexIt (opens in a new tab)`}
                        className="flex items-center justify-between gap-2 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 hover:bg-rose-500/15 transition-colors"
                      >
                        <span className="text-sm font-bold text-rose-700 truncate">Donate via FlexIt</span>
                        <ExternalLink className="h-4 w-4 text-rose-700 shrink-0" aria-hidden="true" />
                      </a>
                    )}
                    {event.donate_flexit_url && (
                      <p className="text-[11px] text-muted-foreground break-all">{event.donate_flexit_url}</p>
                    )}
                    <p className="text-[10px] text-muted-foreground">Opens the host's own link in a new tab. iBloov does not process, verify or guarantee anything paid there.</p>
                  </div>
                </div>
              </div>
            )}

            {event.open_to_sponsorship && (
              <div className="bg-card rounded-2xl border border-border p-6 md:p-8 shadow-sm">
                <div className="flex items-center gap-2 mb-1">
                  <Handshake className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                  <h2 className="text-lg font-bold">Open to sponsorship & brand deals</h2>
                </div>
                <p className="text-xs text-muted-foreground mb-4">
                  The host has flagged this {isTestRun ? "Test Run" : "event"} as open to brand partners. If your brand wants visibility, activations, or co-branded moments, here's how it works.
                </p>
                <div className="grid sm:grid-cols-3 gap-3 mb-5">
                  <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                    <p className="text-xs font-bold mb-1">1. Get a feel</p>
                    <p className="text-[11px] text-muted-foreground">Review the lineup, audience, and {isTestRun ? "Test-Run interest signal" : "expected attendance"}.</p>
                  </div>
                  <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                    <p className="text-xs font-bold mb-1">2. Pitch a fit</p>
                    <p className="text-[11px] text-muted-foreground">Tell the host what your brand wants — stage time, samples, signage, content collab.</p>
                  </div>
                  <div className="p-3 rounded-xl bg-secondary/60 border border-border">
                    <p className="text-xs font-bold mb-1">3. Lock the deal</p>
                    <p className="text-[11px] text-muted-foreground">Agree on perks and budget directly with the host before the event goes live.</p>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button className="rounded-xl flex-1" onClick={() => setSponsorOpen(true)}>
                    <Handshake className="h-4 w-4 mr-1.5" aria-hidden="true" /> Contact the host
                  </Button>
                  <Button variant="outline" className="rounded-xl flex-1" asChild>
                    <Link to="/sponsorships"><ExternalLink className="h-4 w-4 mr-1.5" aria-hidden="true" /> Browse sponsorship hub</Link>
                  </Button>
                </div>
              </div>
            )}
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
            <div className="bg-card rounded-2xl border border-border p-6 shadow-sm sticky top-24">
              {event.requires_rsvp ? (
                <>
                  <h2 className="text-lg font-bold mb-1">RSVP</h2>
                  <p className="text-xs text-muted-foreground mb-5">Let the host know you're coming</p>
                  {hasRsvp ? (
                    <div className="p-4 rounded-xl bg-primary/10 border border-primary/30 text-center">
                      <Check className="w-6 h-6 text-primary mx-auto mb-1" />
                      <p className="text-sm font-bold text-primary">{isGoing ? "You're going!" : rsvpStatus === "maybe" ? "You replied maybe" : "You replied not going"}</p>
                      {!isGoing && <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setRsvpOpen(true)}>Change reply</Button>}
                    </div>
                  ) : (
                    <Button className="w-full rounded-xl h-12 font-bold" onClick={() => setRsvpOpen(true)}>RSVP Now</Button>
                  )}
                  {isTestRun && (
                    <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">Interest only. No payment is taken and nothing is guaranteed.</p>
                  )}
                </>
              ) : (
                <>
                  <h2 className="text-lg font-bold mb-1">Get Tickets</h2>
                  <p className="text-xs text-muted-foreground mb-5">Checkout is unavailable in this preview. Prices are shown for information.</p>

                  <div className="space-y-3 mb-6">
                    {event.tickets.map((ticket: any, i: number) => (
                      <button key={i} onClick={() => setSelectedTicket(i)}
                        className={`w-full text-left p-4 rounded-xl border-2 transition-all ${selectedTicket === i ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/30"}`}>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-bold">{ticket.name}</span>
                          <span className="text-sm font-extrabold text-primary">{ticket.price}</span>
                        </div>
                        <ul className="space-y-1">
                          {ticket.perks.map((perk: string) => (
                            <li key={perk} className="text-xs text-muted-foreground flex items-center gap-1.5"><Check className="w-3 h-3 text-primary shrink-0" />{perk}</li>
                          ))}
                        </ul>
                      </button>
                    ))}
                  </div>

                  <Button className="w-full rounded-xl h-12 text-sm font-bold" onClick={() => setCheckoutOpen(true)}>
                    Checkout unavailable · see options
                  </Button>
                  <p className="text-[10px] text-muted-foreground text-center mt-3">No payment is taken and no ticket is issued here.</p>
                </>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      <CheckoutModal open={checkoutOpen} onOpenChange={setCheckoutOpen} event={event} selectedTicketIndex={selectedTicket} />
      {isDbId && <RsvpDialog open={rsvpOpen} onOpenChange={setRsvpOpen} eventId={id!} eventTitle={event.title} onRsvped={async () => {
        const { data } = await supabase.from("rsvps").select("status").eq("event_id", id!).eq("user_id", user?.id ?? "").limit(1);
        setAccess({ key: saveKey, ticket: hasTicket, rsvp: data?.[0]?.status ?? null });
      }} />}

      <Dialog open={sponsorOpen} onOpenChange={(o) => {
        setSponsorOpen(o);
        if (o) {
          setSponsorMessage(
            `Hi ${event.organizer || "there"},\n\nI'd like to discuss a sponsorship / brand partnership for "${cleanTitle}" on ${event.fullDate || "the event date"}.\n\nA bit about us:\n- Brand: \n- What we'd like to offer: \n- Budget range: \n\nLooking forward to your reply.`
          );
        }
      }}>
        <DialogContent className="rounded-2xl max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Handshake className="h-5 w-5 text-emerald-600" aria-hidden="true" /> Pitch this host
            </DialogTitle>
            <DialogDescription>
              Customize your enquiry below. It is carried to the contact page as a draft and is not sent.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="sponsor-msg" className="text-xs font-semibold">Your message</Label>
              <Textarea
                id="sponsor-msg"
                value={sponsorMessage}
                onChange={(e) => setSponsorMessage(e.target.value)}
                rows={8}
                className="rounded-xl text-xs font-mono"
              />
              <p className="text-[10px] text-muted-foreground">{sponsorMessage.length} characters</p>
            </div>
            {(() => {
              const params = new URLSearchParams({
                topic: "sponsorship",
                eventTitle: cleanTitle,
                eventDate: event.fullDate || "",
                subject: `Sponsorship enquiry — ${cleanTitle}`,
                message: sponsorMessage,
              });
              return (
                <Button asChild className="w-full rounded-xl justify-start" disabled={!sponsorMessage.trim()}>
                  <Link to={`/contact?${params.toString()}`}>
                    <Mail className="h-4 w-4 mr-2" aria-hidden="true" /> Open contact draft (prefilled)
                  </Link>
                </Button>
              );
            })()}
            <Button asChild className="w-full rounded-xl justify-start" variant="outline">
              <Link to="/sponsorships"><Handshake className="h-4 w-4 mr-2" aria-hidden="true" /> Submit an offer via Sponsorship Hub</Link>
            </Button>
            <p className="text-[11px] text-muted-foreground pt-2">Host emails aren't published and nothing here is delivered to the host.</p>
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default EventDetail;
