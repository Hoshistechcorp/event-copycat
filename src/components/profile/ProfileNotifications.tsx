import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Bell } from "lucide-react";

const ProfileNotifications = () => (
  <Card className="rounded-2xl border-border">
    <CardHeader className="pb-3">
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-primary" />
        <CardTitle className="text-base font-bold">Notification Preferences</CardTitle>
      </div>
      <p className="text-xs text-muted-foreground">
        The old switches here were never saved, so they have been removed. Saved demo preferences live in the new preview.
      </p>
    </CardHeader>
    <CardContent>
      <Button asChild className="min-h-11 w-full rounded-xl sm:w-auto"><Link to="/world/preferences">Open saved demo preferences</Link></Button>
    </CardContent>
  </Card>
);

export default ProfileNotifications;
