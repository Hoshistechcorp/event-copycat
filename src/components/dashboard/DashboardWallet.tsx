import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Wallet, ArrowUpRight, ArrowDownLeft, Clock, CreditCard, Loader2, Info, Search } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useCurrency } from "@/contexts/CurrencyContext";
import { Link } from "react-router-dom";
import { usePayoutProfile } from "@/hooks/usePayoutProfile";
import { PAYOUT_METHODS, type PayoutMethod } from "@/lib/payoutOptions";

interface Withdrawal {
  id: string;
  amount: number;
  status: string;
  created_at: string;
}

interface TicketPurchase {
  id: string;
  quantity: number;
  total_amount: number;
  status: string;
  created_at: string;
  ticket_tiers: { name: string } | null;
  events: { title: string } | null;
}

const COMMISSION_RATE = 0.05;

/**
 * Estimated accounting only. Payouts cannot be started yet: no PIN is read or entered and
 * no bank details are held. The creator's saved payout choice is shown with a link to edit it.
 */
const DashboardWallet = () => {
  const { user } = useAuth();
  const { formatPrice, currency } = useCurrency();
  const fmt = (n: number) => formatPrice(String(n));
  const { data: payout } = usePayoutProfile();

  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [ticketSales, setTicketSales] = useState<TicketPurchase[]>([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState<"all" | "sale" | "withdrawal">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "pending" | "failed">("all");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      const [withdrawRes, salesRes] = await Promise.all([
        supabase.from("withdrawals").select("id, amount, status, created_at").eq("user_id", user.id).order("created_at", { ascending: false }),
        supabase.from("ticket_purchases").select("id, quantity, total_amount, status, created_at, ticket_tiers(name), events(title)").order("created_at", { ascending: false }),
      ]);
      if (withdrawRes.data) setWithdrawals(withdrawRes.data as unknown as Withdrawal[]);
      if (salesRes.data) setTicketSales(salesRes.data as unknown as TicketPurchase[]);
      setLoading(false);
    };
    load();
  }, [user]);

  // Estimates from legacy purchase records; these are not verified payments.
  const totalEarned = ticketSales.reduce((sum, s) => sum + Number(s.total_amount), 0);
  const commission = totalEarned * COMMISSION_RATE;
  const availableBalance = totalEarned - commission;
  const pendingWithdrawals = withdrawals.filter(w => w.status === "pending").reduce((sum, w) => sum + Number(w.amount), 0);

  const transactions = [
    ...withdrawals.map((w) => ({
      id: w.id,
      type: "withdrawal" as const,
      description: "Legacy payout request",
      date: w.created_at,
      amount: Number(w.amount),
      status: w.status,
    })),
    ...ticketSales.map((s) => ({
      id: s.id,
      type: "sale" as const,
      description: `${(s.ticket_tiers as any)?.name || "Ticket"} × ${s.quantity} – ${(s.events as any)?.title || "Event"}`,
      date: s.created_at,
      amount: Number(s.total_amount),
      status: s.status,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const filteredTransactions = transactions.filter((t) => {
    if (typeFilter !== "all" && t.type !== typeFilter) return false;
    if (statusFilter !== "all" && t.status !== statusFilter) return false;
    if (searchQuery && !t.description.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const statusColor = (status: string) => {
    switch (status) {
      case "completed": return "bg-green-500/10 text-green-600 border-green-500/20";
      case "pending": return "bg-yellow-500/10 text-yellow-600 border-yellow-500/20";
      case "failed": return "bg-destructive/10 text-destructive border-destructive/20";
      default: return "bg-muted text-muted-foreground";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top row: title + withdraw button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">Wallet</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Estimates in <span className="font-bold text-foreground">{currency.code}</span> from legacy purchase records. These are not verified funds.
          </p>
        </div>
        <div className="sm:text-right">
          <Button className="rounded-xl font-bold text-sm" disabled>
            <ArrowUpRight className="h-4 w-4 mr-2" />
            Payouts unavailable
          </Button>
          <p className="mt-1 text-[11px] text-muted-foreground">Provider verification required.</p>
        </div>
      </div>

      <Card className="rounded-2xl border-border">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-foreground">Payout settings</p>
            <p className="text-xs text-muted-foreground truncate">
              {payout
                ? `${payout.business_name} · ${PAYOUT_METHODS[payout.payout_method as PayoutMethod]?.label ?? payout.payout_method} · ${payout.payout_currency} · provider not connected yet`
                : "Add your business records and choose how you want to be paid."}
            </p>
          </div>
          <Button asChild variant="outline" className="rounded-xl text-sm shrink-0">
            <Link to="/profile?tab=account#payout">{payout ? "Edit payout settings" : "Set up payouts"}</Link>
          </Button>
        </CardContent>
      </Card>

      {/* Balance cards - equal height */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            icon: Wallet,
            label: "Estimated net",
            value: `${fmt(availableBalance)}`,
            sub: "Estimate after 5% commission · not withdrawable",
            primary: true,
          },
          {
            icon: Clock,
            label: "Legacy payout requests",
            value: `${fmt(pendingWithdrawals)}`,
            sub: "Recorded earlier · not being processed",
          },
          {
            icon: CreditCard,
            label: "Estimated gross",
            value: `${fmt(totalEarned)}`,
            sub: "Sum of recorded purchases",
          },
        ].map((card, i) => (
          <motion.div key={card.label} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}>
            <Card className={`rounded-2xl border-border h-full ${card.primary ? "bg-primary text-primary-foreground" : ""}`}>
              <CardContent className="p-5 flex flex-col justify-between h-full">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <card.icon className={`h-4 w-4 ${card.primary ? "opacity-80" : "text-muted-foreground"}`} />
                    <span className={`text-xs font-medium ${card.primary ? "opacity-80" : "text-muted-foreground"}`}>{card.label}</span>
                  </div>
                  <p className="text-3xl font-extrabold">{card.value}</p>
                </div>
                <p className={`text-[11px] mt-3 ${card.primary ? "opacity-70" : "text-muted-foreground"}`}>{card.sub}</p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Commission breakdown */}
      <Card className="rounded-2xl border-border">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-foreground">
            <Info className="h-4 w-4 text-primary" />
            Estimated earnings breakdown
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-muted-foreground">Estimated gross</span>
              <span className="font-bold text-foreground">{fmt(totalEarned)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-border">
              <span className="text-muted-foreground">Platform Commission (5%)</span>
              <span className="font-bold text-destructive">-{fmt(commission)}</span>
            </div>
            <div className="flex justify-between py-1.5">
              <span className="text-muted-foreground font-semibold">Estimated net (not withdrawable)</span>
              <span className="font-extrabold text-foreground">{fmt(availableBalance)}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Recorded activity */}
      <Card className="rounded-2xl border-border">
        <CardHeader className="pb-2">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle className="text-base font-bold text-foreground">Transaction History</CardTitle>
              <p className="text-xs text-muted-foreground">Legacy records, not verified payments</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="h-8 w-[140px] pl-8 text-xs rounded-lg bg-secondary border-border"
                />
              </div>
              <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as any)}>
                <SelectTrigger className="h-8 w-[110px] text-xs rounded-lg bg-secondary border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="sale">Sales</SelectItem>
                  <SelectItem value="withdrawal">Withdrawals</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as any)}>
                <SelectTrigger className="h-8 w-[110px] text-xs rounded-lg bg-secondary border-border">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {filteredTransactions.length === 0 ? (
            <div className="text-center py-10">
              <Clock className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm font-medium text-foreground">
                {transactions.length === 0 ? "No transactions yet" : "No matching transactions"}
              </p>
              <p className="text-xs text-muted-foreground">
                {transactions.length === 0
                  ? "Recorded purchases will appear here"
                  : "Try adjusting your filters"}
              </p>
            </div>
          ) : (
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-xs">Type</TableHead>
                  <TableHead className="text-xs">Details</TableHead>
                  <TableHead className="text-xs">Date</TableHead>
                  <TableHead className="text-xs text-right">Amount</TableHead>
                  <TableHead className="text-xs text-right">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTransactions.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className={`h-7 w-7 rounded-full flex items-center justify-center ${t.type === "sale" ? "bg-green-500/10" : "bg-destructive/10"}`}>
                          {t.type === "sale" ? (
                            <ArrowDownLeft className="h-3.5 w-3.5 text-green-600" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5 text-destructive" />
                          )}
                        </div>
                        <span className="text-xs font-medium capitalize">{t.type === "sale" ? "Recorded purchase" : "Payout request"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{t.description}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {format(new Date(t.date), "MMM d, yyyy")}
                    </TableCell>
                    <TableCell className={`text-xs font-bold text-right ${t.type === "sale" ? "text-green-600" : "text-destructive"}`}>
                      {t.type === "sale" ? "+" : "-"}{fmt(t.amount)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="outline" className={`text-[10px] capitalize ${statusColor(t.status)}`}>
                        {t.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default DashboardWallet;
