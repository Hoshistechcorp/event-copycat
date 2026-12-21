CREATE TABLE public.sponsorship_offer_matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  offer_id UUID NOT NULL UNIQUE REFERENCES public.sponsorship_offers(id) ON DELETE CASCADE,
  host_id UUID NOT NULL,
  brand_owner_id UUID NOT NULL,
  score INTEGER NOT NULL,
  reason TEXT NOT NULL,
  model TEXT NOT NULL,
  review_status TEXT NOT NULL DEFAULT 'needs_review',
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT sponsorship_offer_matches_score_range CHECK (score BETWEEN 0 AND 100),
  CONSTRAINT sponsorship_offer_matches_review_status CHECK (review_status IN ('needs_review','confirmed','rejected'))
);
CREATE INDEX sponsorship_offer_matches_host_idx ON public.sponsorship_offer_matches (host_id);
CREATE INDEX sponsorship_offer_matches_brand_owner_idx ON public.sponsorship_offer_matches (brand_owner_id);

GRANT SELECT ON public.sponsorship_offer_matches TO authenticated;
GRANT UPDATE (review_status, reviewed_by, reviewed_at) ON public.sponsorship_offer_matches TO authenticated;
GRANT ALL ON public.sponsorship_offer_matches TO service_role;

ALTER TABLE public.sponsorship_offer_matches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Host and brand view match" ON public.sponsorship_offer_matches
  FOR SELECT TO authenticated
  USING (host_id = (select auth.uid()) OR brand_owner_id = (select auth.uid()));

CREATE POLICY "Host reviews match" ON public.sponsorship_offer_matches
  FOR UPDATE TO authenticated
  USING (host_id = (select auth.uid()))
  WITH CHECK (host_id = (select auth.uid()) AND reviewed_by = (select auth.uid()) AND review_status IN ('confirmed','rejected'));