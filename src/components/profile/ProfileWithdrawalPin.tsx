import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Lock } from "lucide-react";

/** Retired: this preview never asks for, stores or reads a withdrawal PIN. */
const ProfileWithdrawalPin = () => (
  <Card className="rounded-2xl border-border">
    <CardHeader>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-primary" />
          <CardTitle className="text-sm font-bold text-foreground">Withdrawal PIN</CardTitle>
        </div>
        <Badge variant="outline" className="text-[10px]">Unavailable</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        Provider verification required. PIN entry is switched off in this preview and no PIN is read or shown.
      </p>
    </CardHeader>
  </Card>
);

export default ProfileWithdrawalPin;
