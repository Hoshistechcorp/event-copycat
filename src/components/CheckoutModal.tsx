import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Info } from "lucide-react";
import type { EventItem } from "@/data/events";

interface CheckoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: EventItem & { id: any };
  selectedTicketIndex: number;
}

/** Holding page: legacy checkout is disabled. Nothing is charged, recorded or issued here. */
const CheckoutModal = ({ open, onOpenChange, event, selectedTicketIndex }: CheckoutModalProps) => {
  const ticket: any = event.tickets?.[selectedTicketIndex];
  const title = typeof event.title === "string" ? event.title.replace(/^\[Test Run\]\s*/i, "") : "";
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-extrabold">Checkout is unavailable</DialogTitle>
          <DialogDescription className="text-xs">
            {title}{ticket?.name ? ` · ${ticket.name}` : ""}
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2 rounded-xl border border-border bg-secondary/50 p-3 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Ticket checkout is disabled in this preview. No payment is taken, no ticket is issued and no order is
            recorded. Tickets you already hold stay available under My Tickets.
          </p>
        </div>
        <div className="grid gap-2">
          <Button asChild className="rounded-xl"><Link to="/world/engine">Verified inventory (forthcoming)</Link></Button>
          <Button asChild variant="outline" className="rounded-xl"><Link to="/world/discover">Browse the preview</Link></Button>
          <Button asChild variant="ghost" className="rounded-xl"><Link to="/my-tickets">My Tickets</Link></Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CheckoutModal;
