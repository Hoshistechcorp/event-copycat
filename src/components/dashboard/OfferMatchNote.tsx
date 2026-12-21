import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Loader2, Sparkles, Check, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useReviewOfferMatch, useScoreOffer } from "@/hooks/useSponsorships";
import { matchLabel, type OfferMatch } from "@/lib/offerMatch";

interface Props {
  offerId: string;
  match: OfferMatch | null;
  /** Only the host who received the offer confirms or rejects the suggestion. */
  canReview: boolean;
  canScore: boolean;
}

const OfferMatchNote = ({ offerId, match, canReview, canScore }: Props) => {
  const score = useScoreOffer();
  const review = useReviewOfferMatch();

  if (!match) {
    if (!canScore) return null;
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-border px-3 py-2">
        <span className="text-xs text-muted-foreground">No match score yet.</span>
        <Button
          size="sm"
          variant="outline"
          disabled={score.isPending}
          onClick={() =>
            score.mutate(offerId, {
              onError: (e) => toast({ title: "Couldn't score this offer", description: e.message, variant: "destructive" }),
            })
          }
        >
          {score.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
          {score.isPending ? "Scoring…" : "Score this offer"}
        </Button>
      </div>
    );
  }

  const decide = (decision: "confirmed" | "rejected") =>
    review.mutate(
      { id: match.id, decision },
      { onError: () => toast({ title: "Couldn't save your review", description: "Try again.", variant: "destructive" }) },
    );

  return (
    <div className="rounded-xl border border-border bg-muted/40 px-3 py-2.5 space-y-2" data-testid="offer-match">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="gap-1 text-[11px] font-bold">
          <Sparkles className="h-3 w-3 text-primary" /> {matchLabel(match.score)} · {match.score}/100
        </Badge>
        <span className="text-[11px] text-muted-foreground">AI suggestion</span>
        {match.review_status === "confirmed" && <Badge className="text-[10px]">Match confirmed by host</Badge>}
        {match.review_status === "rejected" && <Badge variant="secondary" className="text-[10px]">Marked not a match by host</Badge>}
        {match.review_status === "needs_review" && !canReview && <Badge variant="secondary" className="text-[10px]">Awaiting host review</Badge>}
      </div>
      <p className="text-xs text-foreground/80">{match.reason}</p>
      {match.review_status === "needs_review" && canReview && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold">Does this match look right to you?</span>
          <Button size="sm" variant="outline" className="h-8" disabled={review.isPending} onClick={() => decide("confirmed")}>
            <Check className="h-3.5 w-3.5 mr-1" /> Confirm match
          </Button>
          <Button size="sm" variant="ghost" className="h-8" disabled={review.isPending} onClick={() => decide("rejected")}>
            <X className="h-3.5 w-3.5 mr-1" /> Not a match
          </Button>
        </div>
      )}
    </div>
  );
};

export default OfferMatchNote;
