import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign } from "lucide-react";
import { useCurrency, currencies } from "@/contexts/CurrencyContext";

const ProfileCurrency = () => {
  const { currency, setCurrency } = useCurrency();

  return (
    <Card className="rounded-2xl border-border">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-primary" />
          <CardTitle className="text-base font-bold">Display Currency</CardTitle>
        </div>
        <p className="text-xs text-muted-foreground">
          Choose how prices are displayed across iBloov. This does not change your payout currency.
        </p>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {currencies.map((c) => (
            <button
              key={c.code}
              onClick={() => setCurrency(c)}
              className={`text-left p-3 rounded-xl border transition-all ${
                currency.code === c.code
                  ? "border-primary bg-primary/10"
                  : "border-border hover:bg-secondary/50"
              }`}
            >
              <div className="text-sm font-bold">{c.symbol} {c.code}</div>
              <div className="text-[10px] text-muted-foreground truncate">{c.name}</div>
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

export default ProfileCurrency;
