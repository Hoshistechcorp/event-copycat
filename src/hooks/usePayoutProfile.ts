import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { PayoutDetails } from "@/lib/payoutOptions";

const COLUMNS =
  "business_name, business_type, country, city, business_address, contact_email, registration_number, payout_method, payout_currency, updated_at";

export type PayoutProfile = PayoutDetails & { updated_at: string };

/** The signed-in creator's saved payout settings, or null when none are saved yet. */
export function usePayoutProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["payout-profile", user?.id],
    enabled: !!user,
    queryFn: async (): Promise<PayoutProfile | null> => {
      const { data, error } = await supabase
        .from("payout_profiles")
        .select(COLUMNS)
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        ...data,
        city: data.city ?? "",
        business_address: data.business_address ?? "",
        registration_number: data.registration_number ?? "",
      } as PayoutProfile;
    },
  });
}

export function useSavePayoutProfile() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: PayoutDetails) => {
      if (!user) throw new Error("Sign in to save payout settings.");
      const { error } = await supabase.from("payout_profiles").upsert(
        {
          user_id: user.id,
          business_name: d.business_name.trim(),
          business_type: d.business_type,
          country: d.country,
          city: d.city.trim() || null,
          business_address: d.business_address.trim() || null,
          contact_email: d.contact_email.trim(),
          registration_number: d.registration_number.trim() || null,
          payout_method: d.payout_method,
          payout_currency: d.payout_currency,
        },
        { onConflict: "user_id" },
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["payout-profile", user?.id] }),
  });
}
