import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Building2, Check, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { currencies } from "@/contexts/CurrencyContext";
import { COUNTRIES } from "@/lib/countries";
import {
  payoutOptionsFor,
  suggestedPayoutCurrency,
  validatePayoutDetails,
  type PayoutDetails,
  type PayoutErrors,
} from "@/lib/payoutOptions";
import { usePayoutProfile, useSavePayoutProfile } from "@/hooks/usePayoutProfile";

const EMPTY: PayoutDetails = {
  business_name: "",
  business_type: "individual",
  country: "",
  city: "",
  business_address: "",
  contact_email: "",
  registration_number: "",
  payout_method: "",
  payout_currency: "USD",
};

const SORTED_COUNTRIES = [...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name));

/** Business records and preferred payout provider. Saves the choice only; no bank details, no money moves. */
const ProfilePayoutSettings = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const { data: saved, isLoading, isError } = usePayoutProfile();
  const save = useSavePayoutProfile();

  const [form, setForm] = useState<PayoutDetails>(EMPTY);
  const [errors, setErrors] = useState<PayoutErrors>({});

  useEffect(() => {
    if (saved) {
      const { updated_at: _u, ...details } = saved;
      setForm(details);
    } else if (saved === null) {
      setForm((f) => (f.contact_email ? f : { ...f, contact_email: user?.email ?? "" }));
    }
  }, [saved, user?.email]);

  const set = <K extends keyof PayoutDetails>(key: K, value: PayoutDetails[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const changeCountry = (code: string) => {
    const options = payoutOptionsFor(code);
    setForm((f) => ({
      ...f,
      country: code,
      payout_method: options.some((o) => o.id === f.payout_method) ? f.payout_method : options[0].id,
      payout_currency: suggestedPayoutCurrency(code),
    }));
    setErrors((e) => ({ ...e, country: undefined, payout_method: undefined, payout_currency: undefined }));
  };

  const options = form.country ? payoutOptionsFor(form.country) : [];

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validatePayoutDetails(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    try {
      await save.mutateAsync(form);
      toast({ title: "Payout settings saved", description: "You can edit these any time." });
    } catch (err) {
      toast({
        title: "Could not save payout settings",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    }
  };

  const fieldError = (key: keyof PayoutDetails) =>
    errors[key] ? <p className="text-[11px] text-destructive">{errors[key]}</p> : null;

  return (
    <Card id="payout" className="rounded-2xl border-border scroll-mt-24">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="h-4 w-4 text-primary shrink-0" />
            <CardTitle className="text-base font-bold">Payout settings</CardTitle>
          </div>
          <Badge variant="outline" className="text-[10px] shrink-0">
            {saved ? "Saved · provider not connected" : "Not set up"}
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Your business records and how you want ticket sales paid out. Options depend on your country.
          This saves your choice only: no bank details are collected here and no money moves until the provider is connected.
        </p>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : isError ? (
          <p className="text-sm text-destructive">Could not load your payout settings. Reload to try again.</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-4" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="payout-business-name" className="text-xs">Business or legal name</Label>
                <Input
                  id="payout-business-name"
                  value={form.business_name}
                  onChange={(e) => set("business_name", e.target.value)}
                  maxLength={120}
                  className="rounded-xl"
                />
                {fieldError("business_name")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payout-business-type" className="text-xs">Business type</Label>
                <Select value={form.business_type} onValueChange={(v) => set("business_type", v as PayoutDetails["business_type"])}>
                  <SelectTrigger id="payout-business-type" className="rounded-xl"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="individual">Individual / sole trader</SelectItem>
                    <SelectItem value="company">Registered company</SelectItem>
                    <SelectItem value="nonprofit">Non-profit</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payout-country" className="text-xs">Country</Label>
                <Select value={form.country} onValueChange={changeCountry}>
                  <SelectTrigger id="payout-country" className="rounded-xl"><SelectValue placeholder="Choose a country" /></SelectTrigger>
                  <SelectContent className="max-h-72">
                    {SORTED_COUNTRIES.map((c) => (
                      <SelectItem key={c.code} value={c.code}>{c.flag} {c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldError("country")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payout-city" className="text-xs">City (optional)</Label>
                <Input id="payout-city" value={form.city} onChange={(e) => set("city", e.target.value)} maxLength={80} className="rounded-xl" />
                {fieldError("city")}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="payout-address" className="text-xs">Business address (optional)</Label>
                <Input id="payout-address" value={form.business_address} onChange={(e) => set("business_address", e.target.value)} maxLength={240} className="rounded-xl" />
                {fieldError("business_address")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payout-email" className="text-xs">Payout contact email</Label>
                <Input id="payout-email" type="email" value={form.contact_email} onChange={(e) => set("contact_email", e.target.value)} maxLength={255} className="rounded-xl" />
                {fieldError("contact_email")}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="payout-registration" className="text-xs">Business registration number (optional)</Label>
                <Input id="payout-registration" value={form.registration_number} onChange={(e) => set("registration_number", e.target.value)} maxLength={60} className="rounded-xl" />
                {fieldError("registration_number")}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">Payout option</p>
              {options.length === 0 ? (
                <p className="text-xs text-muted-foreground">Choose a country to see the payout options for your region.</p>
              ) : (
                <div role="radiogroup" aria-label="Payout option" className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {options.map((o, i) => {
                    const selected = form.payout_method === o.id;
                    return (
                      <button
                        key={o.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => set("payout_method", o.id)}
                        className={`text-left p-3 rounded-xl border transition-all min-h-[64px] ${
                          selected ? "border-primary bg-primary/10" : "border-border hover:bg-secondary/50"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold">{o.label}</span>
                          <span className="flex items-center gap-1.5">
                            {i === 0 && <Badge variant="outline" className="text-[10px]">Recommended</Badge>}
                            {selected && <Check className="h-4 w-4 text-primary" />}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">{o.description}</div>
                      </button>
                    );
                  })}
                </div>
              )}
              {fieldError("payout_method")}
            </div>

            <div className="space-y-1.5 sm:max-w-xs">
              <Label htmlFor="payout-currency" className="text-xs">Payout currency</Label>
              <Select value={form.payout_currency} onValueChange={(v) => set("payout_currency", v)}>
                <SelectTrigger id="payout-currency" className="rounded-xl"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {currencies.map((c) => (
                    <SelectItem key={c.code} value={c.code}>{c.code} · {c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {fieldError("payout_currency")}
            </div>

            <Button type="submit" className="rounded-xl font-bold" disabled={save.isPending}>
              {save.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {saved ? "Save changes" : "Save payout settings"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
};

export default ProfilePayoutSettings;
