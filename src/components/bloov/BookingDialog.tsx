import { saveReturnTo } from "@/lib/returnTo";
import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useCreateBooking } from "@/hooks/useBookings";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";
import { toast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { useCurrency } from "@/contexts/CurrencyContext";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  basePrice: number;
  vendorId?: string;
  packageId?: string;
  prefilledNotes?: string;
}

const BookingDialog = ({ open, onOpenChange, title, basePrice, vendorId, packageId, prefilledNotes }: Props) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { formatPrice } = useCurrency();
  const [eventDate, setEventDate] = useState("");
  const [notes, setNotes] = useState(prefilledNotes ?? "");
  const create = useCreateBooking();
  const today = new Date().toLocaleDateString("sv-SE");

  useEffect(() => {
    if (prefilledNotes !== undefined) setNotes(prefilledNotes);
  }, [prefilledNotes]);

  const handleSubmit = async () => {
    if (create.isPending) return;
    if (eventDate && eventDate < today) {
      toast({ title: "Choose today or a future date", variant: "destructive" });
      return;
    }
    if (!user) {
      toast({ title: "Sign in required", description: "Sign in to request a quote." });
      saveReturnTo();
      navigate("/signin");
      return;
    }
    try {
      await create.mutateAsync({
        vendor_id: vendorId,
        package_id: packageId,
        event_date: eventDate || null,
        total_amount: basePrice,
        deposit_amount: 0,
        notes: notes || null,
      });
      toast({ title: "Quote requested", description: "Check your dashboard for updates. Your date is still unconfirmed." });
      onOpenChange(false);
      setEventDate("");
      setNotes("");
    } catch (e: unknown) {
      toast({ title: "Could not request a quote", description: e instanceof Error ? e.message : "Review the request and try again.", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Request a quote for {title}</DialogTitle>
          <DialogDescription>
            Estimated price {formatPrice(String(basePrice))}. Ask the vendor to confirm rates and availability. No payment is taken and no date is reserved.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label htmlFor="event-date">Preferred event date</Label>
            <Input id="event-date" type="date" min={today} value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="notes">Notes for the vendor</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Guest count, theme, special requests..."
              maxLength={500}
            />
          </div>

        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={create.isPending} className="font-bold">
            {create.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Request quote
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default BookingDialog;
