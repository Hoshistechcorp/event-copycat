import { useState, useRef, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { BadgeCheck, MapPin, ChevronDown, Search, Heart, Calendar, SlidersHorizontal, ArrowLeft, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { allEvents, categories, locations, dateFilters, type EventCategory, type DateFilter } from "@/data/events";
import { useDbEvents } from "@/hooks/useDbEvents";
import { useCurrency } from "@/contexts/CurrencyContext";
import event1 from "@/assets/event-1.jpg";
import event2 from "@/assets/event-2.jpg";
import event3 from "@/assets/event-3.jpg";
import event4 from "@/assets/event-4.jpg";
import event5 from "@/assets/event-5.jpg";
import eventHero from "@/assets/event-hero.jpg";

const bannerEvents = [
  { image: eventHero, title: "Afrobeat Night Out", subtitle: "Eko Hotel · Dec 20", id: null as number | null },
  { image: event1, title: "Vibes & Grills 3.0", subtitle: "Lekki Phase 1 · Oct 12", id: 1 },
  { image: event2, title: "Tech Mixer Lagos", subtitle: "Civic Centre · Oct 15", id: 2 },
  { image: event3, title: "Sip & Paint Night", subtitle: "Birthday Studio X · Oct 18", id: 3 },
  { image: event4, title: "Outdoor Cinema", subtitle: "Park View · Oct 20", id: 4 },
  { image: event5, title: "Comedy Roast Night", subtitle: "The Vault · Oct 22", id: 5 },
];

const EVENTS_PER_PAGE = 8;

// Use the same local calendar as the original listings. Monday starts the week.
function matchesDate(item: { date_iso?: string; fullDate: string }, filter: DateFilter, now: Date) {
  if (filter === "Any Date") return true;
  const event = new Date(item.date_iso || item.fullDate.replace(/^[a-z]+,\s*/i, ""));
  if (!Number.isFinite(event.getTime())) return false;
  const offset = (now.getDay() + 6) % 7;
  const day = (delta: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + delta);
  if (filter === "Today") return event >= day(0) && event < day(1);
  if (filter === "This Month") return event.getFullYear() === now.getFullYear() && event.getMonth() === now.getMonth();
  const start = filter === "This Weekend" ? 5 - offset : -offset;
  return event >= day(start) && event < day(7 - offset);
}

const visibleVenue = (item: { venue: string; location_reveal?: string }) => !item.location_reveal || item.location_reveal === "always";

const Events = () => {
  const [activeCategory, setActiveCategory] = useState<EventCategory>("All");
  const [selectedLocation, setSelectedLocation] = useState<string>("All Locations");
  const [selectedDate, setSelectedDate] = useState<DateFilter>("Any Date");
  const { user } = useAuth();
  const [params, changeParams] = useSearchParams();
  const searchQuery = params.get("q")?.slice(0, 120) ?? "";
  const setSearchQuery = (q: string) => {
    const updated = new URLSearchParams(params);
    if (q) updated.set("q", q);
    else updated.delete("q");
    changeParams(updated, { replace: true, preventScrollReset: true });
  };
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useState<Set<string>>(new Set());
  useEffect(() => {
    const read = () => {
      const prefix = "ibloov.legacy.saved." + (user?.id ?? "visitor") + ".";
      try {
        const ids = Object.keys(localStorage).filter(key => key.startsWith(prefix) && localStorage.getItem(key) === "1");
        setSaved(new Set(ids.map(key => key.slice(prefix.length))));
      } catch { setSaved(new Set()); }
    };
    read();
    window.addEventListener("storage", read);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", read);
      window.removeEventListener("pageshow", read);
    };
  }, [user?.id]);
  const [locationOpen, setLocationOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [locationSearch, setLocationSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(EVENTS_PER_PAGE);
  const locationRef = useRef<HTMLDivElement>(null);
  const dateRef = useRef<HTMLDivElement>(null);

  const { formatPrice } = useCurrency();
  const [bannerIndex, setBannerIndex] = useState(0);

  const { data: dbEvents = [], isLoading } = useDbEvents();

  const combinedEvents = useMemo(() => [...dbEvents, ...allEvents], [dbEvents]);

  useEffect(() => {
    const dismiss = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setLocationOpen(false); setLocationSearch(""); setDateOpen(false); }
    };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (locationRef.current && !locationRef.current.contains(e.target as Node)) {
        setLocationOpen(false);
        setLocationSearch("");
      }
      if (dateRef.current && !dateRef.current.contains(e.target as Node)) {
        setDateOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Auto-cycle banner
  useEffect(() => {
    const interval = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % bannerEvents.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setVisibleCount(EVENTS_PER_PAGE);
  }, [activeCategory, selectedLocation, searchQuery, selectedDate, savedOnly]);

  const options = new Set<string>(["All Locations", ...locations]);
  for (const item of combinedEvents) {
    if (visibleVenue(item) && item.location?.trim()) options.add(item.location.trim());
  }
  const filteredLocations = [...options].filter(loc => loc.toLowerCase().includes(locationSearch.trim().toLowerCase()));
  const now = new Date();
  const term = searchQuery.trim().toLowerCase();
  const filtered = combinedEvents.filter((e) => {
    if (activeCategory !== "All" && e.category !== activeCategory) return false;
    if (selectedLocation !== "All Locations" && (!visibleVenue(e) || e.location?.trim() !== selectedLocation)) return false;
    if (savedOnly && !saved.has(String(e.id))) return false;
    const searchable = [e.title, e.organizer, ...(visibleVenue(e) ? [e.venue, e.location] : [])];
    return matchesDate(e, selectedDate, now) && searchable.some(value => value?.toLowerCase().includes(term));
  });

  const visibleEvents = filtered.slice(0, visibleCount);
  const hasMore = visibleCount < filtered.length;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      {/* Event Image Banner */}
      <section className="relative h-[220px] md:h-[300px] overflow-hidden">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={bannerIndex}
            className="absolute inset-0"
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.6 }}
          >
            {bannerEvents[bannerIndex].id ? (
              <Link to={`/events/${bannerEvents[bannerIndex].id}`} className="block w-full h-full">
                <img src={bannerEvents[bannerIndex].image} alt={bannerEvents[bannerIndex].title} className="w-full h-full object-cover" />
              </Link>
            ) : (
              <img src={bannerEvents[bannerIndex].image} alt={bannerEvents[bannerIndex].title} className="w-full h-full object-cover" />
            )}
          </motion.div>
        </AnimatePresence>
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent pointer-events-none" />
        <div className="absolute bottom-6 left-6 md:left-10 z-10">
          <p className="text-white/70 text-xs font-semibold uppercase tracking-wider mb-1">Featured Event</p>
          <h2 className="text-xl md:text-3xl font-extrabold text-white">{bannerEvents[bannerIndex].title}</h2>
          <p className="text-white/80 text-sm mt-1">{bannerEvents[bannerIndex].subtitle}</p>
        </div>
        <div className="absolute bottom-6 right-6 md:right-10 z-10 flex gap-2">
          <button onClick={() => setBannerIndex((prev) => (prev - 1 + bannerEvents.length) % bannerEvents.length)} className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-sm text-white flex items-center justify-center hover:bg-white/30 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button onClick={() => setBannerIndex((prev) => (prev + 1) % bannerEvents.length)} className="w-9 h-9 rounded-full bg-white/20 backdrop-blur-sm text-white flex items-center justify-center hover:bg-white/30 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        {/* Dots */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10 flex gap-1.5">
          {bannerEvents.map((_, i) => (
            <button key={i} onClick={() => setBannerIndex(i)} className={`w-1.5 h-1.5 rounded-full transition-all ${i === bannerIndex ? "bg-white w-4" : "bg-white/40"}`} />
          ))}
        </div>
      </section>

      {/* Hero Search Banner */}
      <section className="bg-primary py-12 md:py-16">
        <div className="container px-4 md:px-8">
          <div className="flex items-center gap-3 mb-6">
            <Button variant="ghost" size="icon" className="text-primary-foreground hover:bg-primary-foreground/10" asChild>
              <a href="/"><ArrowLeft className="w-5 h-5" /></a>
            </Button>
            <h1 className="text-2xl md:text-4xl font-extrabold text-primary-foreground">
              Find your next experience
            </h1>
          </div>
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <input
                type="search" aria-label="Filter events by name, city, organizer or venue" maxLength={120}
                placeholder="Search events, cities or venues"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full h-12 pl-12 pr-4 rounded-xl bg-background text-foreground text-sm placeholder:text-muted-foreground border-none outline-none focus:ring-2 focus:ring-ring transition-all"
              />
            </div>

            {/* Location dropdown */}
            <div className="relative" ref={locationRef}>
              <button
                aria-expanded={locationOpen} aria-label={"Select city · " + selectedLocation}
                onClick={() => { setLocationOpen(!locationOpen); setDateOpen(false); setLocationSearch(""); }}
                className="h-12 px-4 rounded-xl bg-background text-foreground text-sm font-medium flex items-center gap-2 min-w-[180px] max-w-full md:max-w-[240px] hover:bg-secondary transition-colors"
              >
                <MapPin className="w-4 h-4 text-muted-foreground" />
                <span className="truncate">{selectedLocation === "All Locations" ? "Choose city" : selectedLocation}</span>
                <ChevronDown className={`w-4 h-4 ml-auto text-muted-foreground transition-transform ${locationOpen ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence>
                {locationOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 top-full mt-2 z-50 w-full min-w-[220px] max-w-[90vw] md:right-0 md:left-auto md:w-[280px] bg-card border border-border rounded-xl shadow-lg max-h-[min(50vh,360px)] overflow-y-auto"
                  >
                    <div className="p-2 border-b border-border">
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-accent/10">
                        <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                        <input
                          type="text"
                          aria-label="Find a city" placeholder="Search cities"
                          value={locationSearch}
                          onChange={(e) => setLocationSearch(e.target.value)}
                          className="bg-transparent text-sm outline-none w-full text-foreground placeholder:text-muted-foreground"
                          autoFocus
                        />
                      </div>
                    </div>
                    <p className="px-4 py-2 text-xs text-muted-foreground">Pick a city manually. GPS stays off.</p>
                    {filteredLocations.map((loc) => (
                      <button
                        key={loc}
                        aria-pressed={selectedLocation === loc}
                        onClick={() => { setSelectedLocation(loc); setLocationOpen(false); setLocationSearch(""); }}
                        className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-2 transition-colors ${
                          selectedLocation === loc ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                        }`}
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        {loc}
                      </button>
                    ))}
                    {filteredLocations.length === 0 && (
                      <p className="px-4 py-3 text-sm text-muted-foreground text-center">No locations found</p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Date dropdown */}
            <div className="relative" ref={dateRef}>
              <button
                aria-expanded={dateOpen} aria-label={"Filter date · " + selectedDate}
                onClick={() => { setDateOpen(!dateOpen); setLocationOpen(false); }}
                className="h-12 px-4 rounded-xl bg-background text-foreground text-sm font-medium flex items-center gap-2 min-w-[160px] hover:bg-secondary transition-colors"
              >
                <Calendar className="w-4 h-4 text-muted-foreground" />
                {selectedDate}
                <ChevronDown className={`w-4 h-4 ml-auto text-muted-foreground transition-transform ${dateOpen ? "rotate-180" : ""}`} />
              </button>
              <AnimatePresence>
                {dateOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.15 }}
                    className="absolute left-0 top-full mt-2 z-50 w-[200px] bg-card border border-border rounded-xl shadow-lg overflow-hidden"
                  >
                    {dateFilters.map((df) => (
                      <button
                        key={df}
                        onClick={() => { setSelectedDate(df); setDateOpen(false); }}
                        className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-2 transition-colors ${
                          selectedDate === df ? "bg-primary/10 text-primary font-semibold" : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                        }`}
                      >
                        {df}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>

      {/* Category Tabs + Results */}
      <section className="py-8 md:py-12">
        <div className="container px-4 md:px-8">
          {/* Category pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-hide mb-6">
            <SlidersHorizontal className="w-4 h-4 text-muted-foreground shrink-0 mr-1" />
            <button aria-pressed={savedOnly} onClick={() => setSavedOnly(!savedOnly)}
              className={`flex items-center gap-1 px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap border ${savedOnly ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border"}`}>
              <Heart className="w-4 h-4" fill={savedOnly ? "currentColor" : "none"} /> Saved
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                aria-pressed={activeCategory === cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-all border ${
                  activeCategory === cat
                    ? "bg-primary text-primary-foreground border-primary shadow-md"
                    : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-foreground/30"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Results count */}
          <div className="flex items-center justify-between mb-6">
            <p className="text-sm text-muted-foreground">
              {isLoading ? "Loading..." : `${filtered.length} event${filtered.length !== 1 ? "s" : ""} found`}
              {selectedLocation !== "All Locations" && <span> in <span className="font-semibold text-foreground">{selectedLocation}</span></span>}
              {activeCategory !== "All" && <span> • <span className="font-semibold text-foreground">{activeCategory}</span></span>}
            </p>
          </div>

          {/* Events Grid */}
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeCategory}-${selectedLocation}-${selectedDate}-${savedOnly}`}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.3 }}
              className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
            >
              {visibleEvents.map((event) => (
                <Link to={`/events/${event.id}`} key={event.id}>
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="group bg-card rounded-2xl overflow-hidden border border-border hover:shadow-xl transition-shadow duration-300 cursor-pointer h-full"
                  >
                    <div className="relative overflow-hidden">
                      <img
                        src={event.image}
                        alt={event.title}
                        className="w-full h-52 object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute top-3 left-3 bg-card/90 backdrop-blur-sm text-foreground text-xs font-bold px-3 py-1.5 rounded-lg border border-border">
                        {event.date}
                      </div>
                      {event.verified && (
                        <span className="absolute top-3 right-3 bg-primary/90 backdrop-blur-sm text-primary-foreground text-[10px] font-semibold px-2.5 py-1 rounded-full flex items-center gap-1">
                          <BadgeCheck className="w-3 h-3" /> Verified
                        </span>
                      )}
                      <div className="absolute bottom-3 right-3 bg-card/90 backdrop-blur-sm text-foreground text-xs font-bold px-3 py-1.5 rounded-lg border border-border">
                        {formatPrice(event.price)}
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="text-base font-bold text-card-foreground leading-tight">{event.title}</h3>
                      <p className="text-sm text-muted-foreground mt-1">{event.fullDate} · {event.time}</p>
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <MapPin className="w-3 h-3" />
                        {visibleVenue(event) ? event.venue : "Venue details hidden"}
                      </p>
                      <div className="flex items-center justify-between mt-3 pt-3 border-t border-border">
                        <p className="text-xs text-muted-foreground">by {event.organizer}</p>
                      </div>
                    </div>
                  </motion.div>
                </Link>
              ))}
            </motion.div>
          </AnimatePresence>

          {/* Load More */}
          {hasMore && (
            <div className="flex justify-center mt-10">
              <Button
                variant="outline"
                className="rounded-full px-8"
                onClick={() => setVisibleCount((prev) => prev + EVENTS_PER_PAGE)}
              >
                Load more events ({filtered.length - visibleCount} remaining)
              </Button>
            </div>
          )}

          {!isLoading && filtered.length === 0 && (
            <div className="text-center py-20">
              <Search className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No events found</h3>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                Try adjusting your filters or search to find what you're looking for.
              </p>
              <Button
                variant="outline"
                className="rounded-full mt-6"
                onClick={() => { setSavedOnly(false); setActiveCategory("All"); setSelectedLocation("All Locations"); setSearchQuery(""); setSelectedDate("Any Date"); }}
              >
                Clear all filters
              </Button>
            </div>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Events;
