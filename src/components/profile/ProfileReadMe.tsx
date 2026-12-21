import { Link } from "react-router-dom";
import { BookOpen, Download, ExternalLink, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const READ_ME_DOC_URL = "https://docs.google.com/document/d/17sT9oNGtJUG1H1oQEpSbBlkQxrAMov_4crwKg8-r7zc/edit";
export const READ_ME_PDF_URL = "/guides/ibloov-read-me.pdf";
const emailLink = `mailto:?subject=${encodeURIComponent("iBloov Read Me — Features & User Stories")}&body=${encodeURIComponent(`Explore iBloov's features, user stories and readiness notes:\n\n${READ_ME_DOC_URL}\n\nThe Google Doc owner may need to grant you access. Ticket checkout currently uses simulated payments.`)}`;

export function ReadMeActions() {
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <Button asChild className="min-h-11 rounded-xl"><a href={READ_ME_PDF_URL} download="iBloov-Read-Me.pdf"><Download className="mr-2 h-4 w-4 shrink-0" />Download PDF</a></Button>
      <Button asChild variant="outline" className="min-h-11 rounded-xl"><a href={READ_ME_DOC_URL} target="_blank" rel="noopener noreferrer" aria-label="Open Google Doc in a new tab"><ExternalLink className="mr-2 h-4 w-4 shrink-0" />Open Google Doc</a></Button>
      <Button asChild variant="outline" className="min-h-11 rounded-xl sm:col-span-2"><a href={emailLink}><Mail className="mr-2 h-4 w-4 shrink-0" />Share by email</a></Button>
    </div>
  );
}

export default function ProfileReadMe() {
  return (
    <Card className="rounded-2xl border-border">
      <CardHeader><CardTitle className="flex items-center gap-2 text-base"><BookOpen className="h-5 w-5 text-primary" />Read Me</CardTitle><p className="text-sm text-muted-foreground">Your guide to iBloov: 84 user stories, 14 feature modules, and clear notes on what is simulated.</p></CardHeader>
      <CardContent className="space-y-4">
        <Button asChild variant="secondary" className="w-full min-h-11 rounded-xl"><Link to="/read-me">Read the feature guide</Link></Button>
        <ReadMeActions />
        <p className="text-xs leading-relaxed text-muted-foreground">Email opens a draft in your email app; it does not send automatically. Google Doc access is controlled by its owner.</p>
      </CardContent>
    </Card>
  );
}
