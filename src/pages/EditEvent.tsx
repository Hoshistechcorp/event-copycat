import { saveReturnTo } from "@/lib/returnTo";
import { useState, useEffect, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  CalendarDays, MapPin, Clock, Plus, Trash2, Loader2, ImagePlus,
  DollarSign, Ticket, Type, Users, Music, ChevronLeft, ChevronRight, Check,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface TicketTier {
  id?: string;
  name: string;
  price: string;
  quantity: string;
  description: string;
}

interface Performer {
  id?: string;
  name: string;
  role: string;
}

const CATEGORIES = [
  "Music", "Birthday", "Tech", "Sports", "Food & Drink", "Comedy", "Fashion", "Business", "Other",
];

const STEPS = [
  { label: "Basic Info", icon: Type },
  { label: "Date & Time", icon: CalendarDays },
  { label: "Location", icon: MapPin },
  { label: "Performers", icon: Music },
  { label: "Tickets", icon: Ticket },
];

const EditEvent = () => {
  const { id } = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState(0);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [venue, setVenue] = useState("");
  const [venueAddress, setVenueAddress] = useState("");
  const [category, setCategory] = useState("Music");
  const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const pending = useRef(false);
  const originals = useRef({ tiers: [] as TicketTier[], performers: [] as Performer[] });
  const [performers, setPerformers] = useState<Performer[]>([]);
  const [tiers, setTiers] = useState<TicketTier[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [loadingEvent, setLoadingEvent] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!userId) { saveReturnTo(); navigate("/signin", { replace: true }); return; }
    if (!id) { navigate("/dashboard", { replace: true }); return; }
    let active = true;
    setLoadingEvent(true);
    const fetchEvent = async () => {
      const [{ data: event, error: eventError }, { data: tierData, error: tierError }, { data: perfData, error: perfError }] = await Promise.all([
        supabase.from("events").select("*").eq("id", id).eq("host_id", userId).single(),
        supabase.from("ticket_tiers").select("*").eq("event_id", id).order("created_at"),
        supabase.from("performers").select("*").eq("event_id", id).order("created_at"),
      ]);

      if (!active) return;
      if (eventError || !event || tierError || perfError || !tierData || !perfData) {
        toast({ title: "Could not load the full event. No changes were saved.", variant: "destructive" });
        navigate("/dashboard");
        return;
      }

      setTitle(event.title);
      setDescription(event.description || "");
      const formatDT = (d: string) => d ? new Date(d).toISOString().slice(0, 16) : "";
      setDate(formatDT(event.date));
      setEndDate(event.end_date ? formatDT(event.end_date) : "");
      setVenue(event.venue);
      setVenueAddress(event.venue_address || "");
      setCategory(event.category || "Music");
      setCurrentImageUrl(event.image_url);
      setImagePreview(event.image_url);
      setImageFile(null);
      const loadedTiers = tierData.map(t => ({
        id: t.id, name: t.name, price: String(t.price), quantity: String(t.quantity), description: t.description || ""
      }));
      const loadedPerformers = perfData.map(p => ({id: p.id, name: p.name, role: p.role || "Performer"}));
      originals.current = {tiers: loadedTiers, performers: loadedPerformers};
      setTiers(loadedTiers.length ? loadedTiers : [{name:"General Admission",price:"0",quantity:"100",description:""}]);
      setPerformers(loadedPerformers);
      setLoadingEvent(false);
    };
    fetchEvent().catch(() => {
      if (!active) return;
      toast({ title: "Event unavailable. Try again.", variant: "destructive" });
      navigate("/dashboard", { replace: true });
    });
    return () => { active = false; };
  }, [authLoading, userId, id, navigate, toast]);

  if (authLoading || loadingEvent) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || !id) return null;

  const validateStep = (s: number): string | null => {
    if (s === 0 && !title.trim()) return "Event title is required.";
    if (s === 1 && !date) return "Start date & time is required.";
    if (s === 2 && !venue.trim()) return "Venue name is required.";
    if (s === 4 && tiers.some((t) => !t.name.trim())) return "Every ticket tier needs a name.";
    return null;
  };

  const goNext = () => {
    const err = validateStep(step);
    if (err) { setError(err); return; }
    setError("");
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

  const goBack = () => { setError(""); setStep((s) => Math.max(s - 1, 0)); };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) { setImageFile(file); setImagePreview(URL.createObjectURL(file)); }
  };

  const addPerformer = () => { if (performers.length >= 10) return; setPerformers([...performers, { name: "", role: "Performer" }]); };
  const removePerformer = (i: number) => { if (!performers[i]?.id) setPerformers(performers.filter((_, idx) => idx !== i)); };
  const updatePerformer = (i: number, field: keyof Performer, value: string) => {
    const updated = [...performers]; updated[i] = { ...updated[i], [field]: value }; setPerformers(updated);
  };

  const addTier = () => { if (tiers.length >= 5) return; setTiers([...tiers, { name: "", price: "0", quantity: "50", description: "" }]); };
  const removeTier = (i: number) => { if (tiers.length <= 1 || tiers[i]?.id) return; setTiers(tiers.filter((_, idx) => idx !== i)); };
  const updateTier = (i: number, field: keyof TicketTier, value: string) => {
    const updated = [...tiers]; updated[i] = { ...updated[i], [field]: value }; setTiers(updated);
  };

  const handleSubmit = async (newStatus: "draft" | "published") => {
    if (pending.current) return;
    for (let i = 0; i < STEPS.length; i++) {
      const problem = validateStep(i);
      if (problem) { setStep(i); setError(problem); return; }
    }
    if (!tiers.length || tiers.some(t => !Number.isSafeInteger(Number(t.quantity)) || Number(t.quantity) < 1 ||
      !t.price.trim() || !Number.isFinite(Number(t.price)) || Number(t.price) < 0)) {
      setError("Enter valid prices and whole ticket quantities."); return;
    }
    if (performers.some(p => p.id && !p.name.trim())) { setStep(3); setError("Saved performers need a name."); return; }
    pending.current = true;
    setError("");
    setSubmitting(true);
    let stage = "cover image";
    try {

    let imageUrl = currentImageUrl;
    if (imageFile) {
      const ext = imageFile.name.split(".").pop();
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage.from("event-images").upload(path, imageFile);
      if (uploadErr) throw uploadErr;
      const { data: urlData } = supabase.storage.from("event-images").getPublicUrl(path);
      imageUrl = urlData.publicUrl;
    }

    // Keep existing IDs, sold counts, test fees, avatar URLs and any fields this form does not edit.
    stage = "ticket tiers";
    for (const [i, tier] of tiers.entries()) {
      if (originals.current.tiers.includes(tier)) continue;
      const fields = { name: tier.name.trim(), price: Number(tier.price), quantity: Number(tier.quantity), description: tier.description.trim() || null };
      const req = tier.id
        ? supabase.from("ticket_tiers").update(fields).eq("event_id", id).eq("id", tier.id)
        : supabase.from("ticket_tiers").insert({ ...fields, event_id: id });
      const { data, error } = await req.select("id").single();
      if (error || !data?.id) throw new Error("Ticket update failed");
      const saved = { ...tier, id: data.id };
      originals.current.tiers = originals.current.tiers.map(t => t.id === data.id ? saved : t);
      if (!tier.id) originals.current.tiers.push(saved);
      setTiers(rows => rows.map((t, j) => i === j ? saved : t));
    }
    stage = "performers";
    for (const [i, person] of performers.entries()) {
      if (!person.name.trim() || originals.current.performers.includes(person)) continue;
      const fields = { name: person.name.trim(), role: person.role.trim() || "Performer" };
      const req = person.id
        ? supabase.from("performers").update(fields).eq("event_id", id).eq("id", person.id)
        : supabase.from("performers").insert({ ...fields, event_id: id });
      const { data, error } = await req.select("id").single();
      if (error || !data?.id) throw new Error("Performer update failed");
      const saved = { ...person, id: data.id };
      originals.current.performers = originals.current.performers.map(p => p.id === data.id ? saved : p);
      if (!person.id) originals.current.performers.push(saved);
      setPerformers(rows => rows.map((p, j) => i === j ? saved : p));
    }
    stage = "event details";
    const { data: updated, error: eventErr } = await supabase.from("events").update({
      title: title.trim(), description: description.trim() || null, date,
      end_date: endDate || null, venue: venue.trim() || "Online", venue_address: venueAddress.trim() || null,
      category, image_url: imageUrl, status: newStatus,
    }).eq("id", id).eq("host_id", user.id).select("id").single();
    if (eventErr || !updated?.id) throw new Error("Event update failed");

    toast({ title: "Event updated successfully" });
    navigate("/dashboard");
    } catch {
      setError("Could not confirm " + stage + ". Your form is open. Check the event before retrying as some changes may have been saved.");
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 0:
        return (
          <div className="space-y-5">
            <div>
              <label className="text-sm font-semibold text-foreground mb-2 block">Event Cover Image</label>
              <label htmlFor="event-image" className="flex items-center justify-center w-full h-48 rounded-2xl border-2 border-dashed border-border bg-secondary/50 cursor-pointer hover:border-primary/50 transition-colors overflow-hidden">
                {imagePreview ? <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" /> : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground"><ImagePlus className="h-8 w-8" /><span className="text-sm font-medium">Click to upload image</span></div>
                )}
              </label>
              <input id="event-image" type="file" accept="image/*" className="hidden" onChange={handleImageChange} />
            </div>
            <div>
              <label className="text-sm font-semibold text-foreground mb-1.5 block">Event Title *</label>
              <div className="relative">
                <Type className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Give your event a catchy title" className="rounded-xl pl-10 h-12 bg-secondary border-border" maxLength={200} />
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold text-foreground mb-1.5 block">Category</label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((c) => (
                  <button key={c} type="button" onClick={() => setCategory(c)}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${category === c ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground hover:text-foreground"}`}>
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold text-foreground mb-1.5 block">Description</label>
              <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe what attendees can expect..." className="rounded-xl bg-secondary border-border min-h-[120px]" maxLength={2000} />
            </div>
          </div>
        );
      case 1:
        return (
          <div className="space-y-5">
            <div>
              <label className="text-sm font-semibold text-foreground mb-1.5 block">Start Date & Time *</label>
              <div className="relative">
                <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} className="rounded-xl pl-10 h-12 bg-secondary border-border" />
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold text-foreground mb-1.5 block">End Date & Time</label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="rounded-xl pl-10 h-12 bg-secondary border-border" />
              </div>
            </div>
            <div className="p-4 rounded-xl bg-secondary/50 border border-border">
              <p className="text-xs text-muted-foreground">💡 Tip: Setting an end date helps attendees plan their schedule. Doors typically open 30 minutes before the start time.</p>
            </div>
          </div>
        );
      case 2:
        return (
          <div className="space-y-5">
            <div>
              <label className="text-sm font-semibold text-foreground mb-1.5 block">Venue Name *</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input value={venue} onChange={(e) => setVenue(e.target.value)} placeholder="e.g. The Grand Arena" className="rounded-xl pl-10 h-12 bg-secondary border-border" maxLength={200} />
              </div>
            </div>
            <div>
              <label className="text-sm font-semibold text-foreground mb-1.5 block">Full Address</label>
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input value={venueAddress} onChange={(e) => setVenueAddress(e.target.value)} placeholder="123 Main St, City, Country" className="rounded-xl pl-10 h-12 bg-secondary border-border" maxLength={300} />
              </div>
            </div>
            <div className="p-4 rounded-xl bg-secondary/50 border border-border">
              <p className="text-xs text-muted-foreground">📍 A full address helps attendees navigate to the venue. It will be displayed with a map on the event page.</p>
            </div>
          </div>
        );
      case 3:
        return (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Performers</h3>
                <p className="text-xs text-muted-foreground">Add artists, speakers, or performers</p>
              </div>
              <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={addPerformer} disabled={performers.length >= 10}>
                <Plus className="h-4 w-4 mr-1" /> Add
              </Button>
            </div>
            {performers.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Users className="h-10 w-10 text-muted-foreground/40 mb-3" />
                <p className="text-sm text-muted-foreground mb-1">No performers added yet</p>
                <p className="text-xs text-muted-foreground mb-4">This step is optional</p>
                <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={addPerformer}>
                  <Plus className="h-4 w-4 mr-1" /> Add Performer
                </Button>
              </div>
            )}
            <div className="space-y-3">
              {performers.map((p, i) => (
                <div key={i} className="flex gap-3 items-start p-4 rounded-xl border border-border bg-card">
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-foreground mb-1 block">Name *</label>
                      <Input value={p.name} onChange={(e) => updatePerformer(i, "name", e.target.value)} placeholder="Performer name" className="rounded-xl h-10 bg-secondary border-border text-sm" maxLength={100} />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground mb-1 block">Role</label>
                      <Input value={p.role} onChange={(e) => updatePerformer(i, "role", e.target.value)} placeholder="e.g. DJ, Singer" className="rounded-xl h-10 bg-secondary border-border text-sm" maxLength={100} />
                    </div>
                  </div>
                  {!p.id && <button type="button" aria-label="Remove new performer" onClick={() => removePerformer(i)} className="text-destructive hover:text-destructive/80 transition-colors mt-6">
                    <Trash2 className="h-4 w-4" />
                  </button>}
                </div>
              ))}
            </div>
          </div>
        );
      case 4:
        return (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Ticket Tiers</h3>
                <p className="text-xs text-muted-foreground">Edit existing tiers in place to keep issued tickets linked.</p>
              </div>
              <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={addTier} disabled={tiers.length >= 5}>
                <Plus className="h-4 w-4 mr-1" /> Add Tier
              </Button>
            </div>
            <div className="space-y-4">
              {tiers.map((tier, i) => (
                <div key={i} className="p-5 rounded-2xl border border-border bg-card space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Tier {i + 1}</span>
                    {tiers.length > 1 && !tier.id && (
                      <button type="button" aria-label="Remove new tier" onClick={() => removeTier(i)} className="text-destructive hover:text-destructive/80 transition-colors"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-foreground mb-1 block">Name *</label>
                      <div className="relative">
                        <Ticket className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input value={tier.name} onChange={(e) => updateTier(i, "name", e.target.value)} placeholder="e.g. VIP" className="rounded-xl pl-10 h-10 bg-secondary border-border text-sm" maxLength={100} />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground mb-1 block">Price</label>
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input type="number" min="0" step="0.01" value={tier.price} onChange={(e) => updateTier(i, "price", e.target.value)} className="rounded-xl pl-10 h-10 bg-secondary border-border text-sm" />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-foreground mb-1 block">Quantity</label>
                      <Input type="number" min="1" value={tier.quantity} onChange={(e) => updateTier(i, "quantity", e.target.value)} className="rounded-xl h-10 bg-secondary border-border text-sm" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-foreground mb-1 block">Description</label>
                    <Input value={tier.description} onChange={(e) => updateTier(i, "description", e.target.value)} placeholder="What's included?" className="rounded-xl h-10 bg-secondary border-border text-sm" maxLength={300} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      default: return null;
    }
  };

  const isLastStep = step === STEPS.length - 1;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container max-w-3xl px-4 py-10 md:py-16">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-3xl font-extrabold text-foreground mb-1">Edit Event</h1>
          <p className="text-muted-foreground mb-8">Step {step + 1} of {STEPS.length}</p>

          {/* Stepper */}
          <div className="flex items-center gap-1 mb-8">
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              const isActive = i === step;
              const isCompleted = i < step;
              return (
                <div key={s.label} className="flex items-center flex-1">
                  <button type="button" onClick={() => { if (i <= step) { setError(""); setStep(i); } }}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all w-full justify-center ${
                      isActive ? "bg-primary text-primary-foreground"
                        : isCompleted ? "bg-primary/10 text-primary cursor-pointer hover:bg-primary/20"
                        : "bg-secondary text-muted-foreground"
                    }`}>
                    {isCompleted ? <Check className="h-3.5 w-3.5" /> : <Icon className="h-3.5 w-3.5" />}
                    <span className="hidden sm:inline">{s.label}</span>
                  </button>
                </div>
              );
            })}
          </div>

          {error && <div role="alert" className="p-3 rounded-xl bg-destructive/10 text-destructive text-sm font-medium mb-6">{error}</div>}

          <fieldset disabled={submitting} className="min-w-0">
          <AnimatePresence mode="wait">
            <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }} className="min-h-[300px]">
              {renderStep()}
            </motion.div>
          </AnimatePresence>
          </fieldset>

          <div className="flex flex-col sm:flex-row gap-3 mt-10">
            {step > 0 && (
              <Button type="button" variant="outline" className="rounded-xl h-12 font-bold" disabled={submitting} onClick={goBack}>
                <ChevronLeft className="h-4 w-4 mr-1" /> Back
              </Button>
            )}
            <div className="flex-1" />
            {isLastStep ? (
              <div className="flex gap-3">
                <Button type="button" variant="outline" className="rounded-xl h-12 font-bold" disabled={submitting} onClick={() => handleSubmit("draft")}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save as Draft"}
                </Button>
                <Button type="button" className="rounded-xl h-12 font-bold" disabled={submitting} onClick={() => handleSubmit("published")}>
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update & Publish"}
                </Button>
              </div>
            ) : (
              <Button type="button" className="rounded-xl h-12 font-bold" onClick={goNext}>
                Next <ChevronRight className="h-4 w-4 ml-1" />
              </Button>
            )}
          </div>
        </motion.div>
      </div>
      <Footer />
    </div>
  );
};

export default EditEvent;
