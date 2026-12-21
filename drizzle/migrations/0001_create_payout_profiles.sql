CREATE TABLE public.payout_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE,
  business_name text NOT NULL CHECK (char_length(business_name) BETWEEN 2 AND 120),
  business_type text NOT NULL DEFAULT 'individual' CHECK (business_type IN ('individual','company','nonprofit')),
  country text NOT NULL CHECK (country ~ '^[A-Z]{2}$'),
  city text CHECK (city IS NULL OR char_length(city) <= 80),
  business_address text CHECK (business_address IS NULL OR char_length(business_address) <= 240),
  contact_email text NOT NULL CHECK (char_length(contact_email) <= 255),
  registration_number text CHECK (registration_number IS NULL OR char_length(registration_number) <= 60),
  payout_method text NOT NULL CHECK (payout_method IN ('stripe_connect','paystack','flutterwave','wise')),
  payout_currency text NOT NULL CHECK (payout_currency ~ '^[A-Z]{3}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payout_profiles TO authenticated;
GRANT ALL ON public.payout_profiles TO service_role;

ALTER TABLE public.payout_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read their payout settings" ON public.payout_profiles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Owners create their payout settings" ON public.payout_profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners update their payout settings" ON public.payout_profiles
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owners delete their payout settings" ON public.payout_profiles
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.touch_payout_profiles_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER payout_profiles_touch_updated_at
  BEFORE UPDATE ON public.payout_profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_payout_profiles_updated_at();