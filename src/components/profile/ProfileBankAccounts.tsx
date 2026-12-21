import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Building2 } from "lucide-react";

/** Retired: this preview does not collect, load or display bank details. */
const ProfileBankAccounts = () => (
  <Card className="rounded-2xl border-border">
    <CardHeader>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="h-4 w-4 text-primary" />
          <CardTitle className="text-sm font-bold text-foreground">Payout details</CardTitle>
        </div>
        <Badge variant="outline" className="text-[10px]">Unavailable</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        Provider verification required. Bank details are not collected or shown in this preview.
      </p>
    </CardHeader>
  </Card>
);

export default ProfileBankAccounts;
