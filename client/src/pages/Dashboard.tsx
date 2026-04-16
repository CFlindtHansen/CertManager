import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/components/ThemeProvider";
import LogoutButton from "@/components/LogoutButton";
import {
  Shield, Plus, Moon, Sun, AlertTriangle, CheckCircle2, Clock, XCircle,
  ChevronRight, Database, Mail, Building2, CreditCard, BarChart3, Trash2
} from "lucide-react";
import type { Certificate } from "@shared/schema";

type CertWithStatus = Certificate & { status: "active" | "expiring" | "expired" | "renewed"; daysUntilExpiry: number };

const PROVIDERS = [
  "MitID Erhverv",
  "Nets DanID",
  "GlobalSign",
  "DigiCert",
  "Sectigo",
  "Let's Encrypt",
  "Microsoft CA",
  "Intern CA",
  "Anden",
];
const CERTIFICATE_TYPES = [
  "OCES virksomhed",
  "OCES medarbejder",
  "OCES funktionscertifikat",
  "TLS/SSL",
  "Client Authentication",
  "Code Signing",
  "S/MIME",
  "Document Signing",
  "Andet",
];

const providerIcon: Record<string, React.ReactNode> = {
  GlobalSign: <Shield className="w-4 h-4" />,
  DigiCert: <Shield className="w-4 h-4" />,
  Sectigo: <Shield className="w-4 h-4" />,
  "Let's Encrypt": <Shield className="w-4 h-4" />,
  "MitID Erhverv": <CreditCard className="w-4 h-4" />,
  "Nets DanID": <CreditCard className="w-4 h-4" />,
  "Microsoft CA": <Building2 className="w-4 h-4" />,
  "Intern CA": <Database className="w-4 h-4" />,
};

function statusConfig(status: string, days: number) {
  if (status === "expired") return { label: "Udløbet", color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400", icon: <XCircle className="w-3.5 h-3.5" /> };
  if (status === "expiring") return { label: `Udløber om ${days} dage`, color: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400", icon: <AlertTriangle className="w-3.5 h-3.5" /> };
  if (status === "renewed") return { label: "Fornyet", color: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400", icon: <CheckCircle2 className="w-3.5 h-3.5" /> };
  return { label: `Aktivt — ${days} dage tilbage`, color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400", icon: <CheckCircle2 className="w-3.5 h-3.5" /> };
}

function TimelineBar({ certs }: { certs: CertWithStatus[] }) {
  const sorted = [...certs].sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime());
  const now = new Date();
  const yearStart = new Date("2026-01-01");
  const yearEnd = new Date("2026-12-31");
  const totalMs = yearEnd.getTime() - yearStart.getTime();
  const nowPct = Math.max(0, Math.min(100, ((now.getTime() - yearStart.getTime()) / totalMs) * 100));

  const months = ["Jan", "Feb", "Mar", "Apr", "Maj", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dec"];

  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-primary" />
          Udløbsoversigt 2026
        </CardTitle>
      </CardHeader>
      <CardContent>
        {/* Month labels */}
        <div className="flex mb-2">
          {months.map((m) => (
            <div key={m} className="flex-1 text-xs text-muted-foreground text-center">{m}</div>
          ))}
        </div>

        {/* Timeline track */}
        <div className="relative h-2 bg-muted rounded-full mb-4">
          {/* Today marker */}
          <div
            className="absolute top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary/80 z-20"
            style={{ left: `${nowPct}%` }}
          >
            <div className="absolute top-5 -translate-x-1/2 text-xs font-medium text-primary whitespace-nowrap">I dag</div>
          </div>

          {/* Warning zone: next 90 days */}
          <div
            className="absolute top-0 h-full bg-amber-200/50 dark:bg-amber-900/30 rounded-full"
            style={{
              left: `${nowPct}%`,
              width: `${Math.min(25, 100 - nowPct)}%`,
            }}
          />
        </div>

        {/* Certificate bars */}
        <div className="space-y-2">
          {sorted.map((cert) => {
            const issuedMs = new Date(cert.issuedDate).getTime();
            const expiryMs = new Date(cert.expiryDate).getTime();
            const startPct = Math.max(0, Math.min(100, ((issuedMs - yearStart.getTime()) / totalMs) * 100));
            const endPct = Math.max(0, Math.min(100, ((expiryMs - yearStart.getTime()) / totalMs) * 100));
            const { color } = statusConfig(cert.status, cert.daysUntilExpiry);

            return (
              <div key={cert.id} className="flex items-center gap-2">
                <div className="w-40 text-xs text-muted-foreground truncate">{cert.name}</div>
                <div className="flex-1 relative h-5 bg-muted/50 rounded">
                  <div
                    className={`absolute top-0 h-full rounded flex items-center px-1.5 text-xs font-medium whitespace-nowrap overflow-hidden ${
                      cert.status === "expired" ? "bg-red-500/70" :
                      cert.status === "expiring" ? "bg-amber-400/80" :
                      "bg-green-500/70"
                    } text-white`}
                    style={{ left: `${startPct}%`, width: `${Math.max(2, endPct - startPct)}%` }}
                    title={`${cert.issuedDate} → ${cert.expiryDate}`}
                  >
                    {(endPct - startPct) > 8 ? cert.certificateType : ""}
                  </div>
                </div>
                <div className="w-28 text-right">
                  <span className={`text-xs px-1.5 py-0.5 rounded-full ${color} flex items-center gap-1 justify-end`}>
                    {cert.daysUntilExpiry > 0 ? `${cert.daysUntilExpiry}d` : "Udløbet"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function AddCertDialog({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: "", provider: "", certificateType: "OCES virksomhed",
    issuedDate: "2023-01-01", expiryDate: "2026-01-01",
    referenceNumber: "", notes: "", status: "active",
  });

  const mutation = useMutation({
    mutationFn: (data: typeof form) => apiRequest("POST", "/api/certificates", data),
    onSuccess: () => {
      setOpen(false);
      onSuccess();
      toast({ title: "Certifikat oprettet", description: "Tjeklisten er automatisk genereret." });
    },
    onError: () => toast({ title: "Fejl", description: "Kunne ikke oprette certifikat.", variant: "destructive" }),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button data-testid="button-add-certificate" className="gap-2">
          <Plus className="w-4 h-4" /> Tilføj certifikat
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Nyt certifikat</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 mt-2">
          <div>
            <Label>Navn / formål</Label>
            <Input
              data-testid="input-cert-name"
              placeholder="fx Produktion API-gateway"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Udsteder / leverandør</Label>
              <Select value={form.provider} onValueChange={(v) => setForm((f) => ({ ...f, provider: v }))}>
                <SelectTrigger data-testid="select-provider">
                  <SelectValue placeholder="Vælg udsteder" />
                </SelectTrigger>
                <SelectContent>
                  {PROVIDERS.map((provider) => <SelectItem key={provider} value={provider}>{provider}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Certifikattype</Label>
              <Select value={form.certificateType} onValueChange={(v) => setForm((f) => ({ ...f, certificateType: v }))}>
                <SelectTrigger data-testid="select-cert-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CERTIFICATE_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Udstedt dato</Label>
              <Input type="date" value={form.issuedDate} onChange={(e) => setForm((f) => ({ ...f, issuedDate: e.target.value }))} />
            </div>
            <div>
              <Label>Udløbsdato</Label>
              <Input type="date" value={form.expiryDate} onChange={(e) => setForm((f) => ({ ...f, expiryDate: e.target.value }))} />
            </div>
          </div>
          <div>
            <Label>Reference / serienummer (valgfrit)</Label>
            <Input
              data-testid="input-serial"
              placeholder="fx TLS-2024-001"
              value={form.referenceNumber}
              onChange={(e) => setForm((f) => ({ ...f, referenceNumber: e.target.value }))}
            />
          </div>
          <div>
            <Label>Noter</Label>
            <Textarea
              placeholder="Formål, ansvarlig, særlige instrukser..."
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </div>
          <Button
            data-testid="button-submit-cert"
            className="w-full"
            disabled={!form.name || !form.provider || mutation.isPending}
            onClick={() => mutation.mutate(form)}
          >
            {mutation.isPending ? "Opretter..." : "Opret certifikat"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Dashboard() {
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();

  const { data: certs = [], isLoading } = useQuery<CertWithStatus[]>({
    queryKey: ["/api/certificates"],
  });

  const seedMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/seed", {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/certificates"] });
      toast({ title: "Demo-data indlæst", description: "4 eksempelcertifikater er oprettet med standardtjeklister." });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/certificates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/certificates"] });
    },
  });

  const expiredCount = certs.filter((c) => c.status === "expired").length;
  const expiringCount = certs.filter((c) => c.status === "expiring").length;
  const activeCount = certs.filter((c) => c.status === "active").length;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {/* Logo */}
            <svg aria-label="Certificate Manager" viewBox="0 0 32 32" fill="none" className="w-8 h-8">
              <rect x="2" y="2" width="28" height="28" rx="6" fill="hsl(var(--primary))" />
              <rect x="8" y="10" width="16" height="2.5" rx="1.25" fill="white" opacity="0.9" />
              <rect x="8" y="14.75" width="12" height="2.5" rx="1.25" fill="white" opacity="0.7" />
              <rect x="8" y="19.5" width="9" height="2.5" rx="1.25" fill="white" opacity="0.5" />
              <circle cx="24" cy="22" r="5" fill="hsl(var(--accent))" />
              <path d="M21.5 22l2 2 3-3" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <div>
              <h1 className="text-sm font-semibold text-foreground leading-tight">Certifikat Manager</h1>
              <p className="text-xs text-muted-foreground">Overblik over certifikater og fornyelser</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LogoutButton />
            <Button
              variant="ghost"
              size="icon"
              data-testid="button-theme-toggle"
              onClick={toggleTheme}
              aria-label="Skift tema"
            >
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
            <AddCertDialog onSuccess={() => queryClient.invalidateQueries({ queryKey: ["/api/certificates"] })} />
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          <Card data-testid="stat-active">
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Aktive</p>
                  <p className="text-2xl font-bold text-green-600 dark:text-green-400">{activeCount}</p>
                </div>
                <CheckCircle2 className="w-8 h-8 text-green-500/30" />
              </div>
            </CardContent>
          </Card>
          <Card data-testid="stat-expiring" className={expiringCount > 0 ? "border-amber-300 dark:border-amber-800" : ""}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Udløber snart</p>
                  <p className="text-2xl font-bold text-amber-600 dark:text-amber-400">{expiringCount}</p>
                </div>
                <AlertTriangle className={`w-8 h-8 text-amber-500/30 ${expiringCount > 0 ? "badge-expiring" : ""}`} />
              </div>
            </CardContent>
          </Card>
          <Card data-testid="stat-expired" className={expiredCount > 0 ? "border-red-300 dark:border-red-900" : ""}>
            <CardContent className="pt-4 pb-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground mb-0.5">Udløbet</p>
                  <p className="text-2xl font-bold text-red-600 dark:text-red-400">{expiredCount}</p>
                </div>
                <XCircle className="w-8 h-8 text-red-500/30" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Timeline */}
        {certs.length > 0 && <TimelineBar certs={certs} />}

        {/* Certificate list */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-foreground">
            Certifikater ({certs.length})
          </h2>
          {certs.length === 0 && (
            <Button
              variant="outline"
              size="sm"
              data-testid="button-seed"
              onClick={() => seedMutation.mutate()}
              disabled={seedMutation.isPending}
            >
              {seedMutation.isPending ? "Indlæser..." : "Indlæs demo-data"}
            </Button>
          )}
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : certs.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Shield className="w-10 h-10 text-muted-foreground/40 mb-3" />
              <p className="text-sm font-medium text-muted-foreground mb-1">Ingen certifikater registreret</p>
              <p className="text-xs text-muted-foreground/70 mb-4">Tilføj et certifikat eller indlæs demo-data</p>
              <Button
                variant="outline"
                size="sm"
                data-testid="button-seed-empty"
                onClick={() => seedMutation.mutate()}
                disabled={seedMutation.isPending}
              >
                {seedMutation.isPending ? "Indlæser..." : "Indlæs demo-data"}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {[...certs]
              .sort((a, b) => a.daysUntilExpiry - b.daysUntilExpiry)
              .map((cert) => {
                const { label, color, icon } = statusConfig(cert.status, cert.daysUntilExpiry);
                return (
                  <Card
                    key={cert.id}
                    data-testid={`card-cert-${cert.id}`}
                    className="hover:shadow-md transition-shadow cursor-pointer group"
                  >
                    <CardContent className="py-4 px-5">
                      <div className="flex items-center gap-4">
                        {/* System icon */}
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                          cert.status === "expired" ? "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400" :
                          cert.status === "expiring" ? "bg-amber-100 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400" :
                          "bg-primary/10 text-primary"
                        }`}>
                          {providerIcon[cert.provider] || <Shield className="w-4 h-4" />}
                        </div>

                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            <p className="text-sm font-medium text-foreground truncate">{cert.name}</p>
                            <span className="text-xs text-muted-foreground shrink-0">{cert.certificateType}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {cert.provider} · Udløber {new Date(cert.expiryDate).toLocaleDateString("da-DK", { day: "numeric", month: "short", year: "numeric" })}
                          </p>
                        </div>

                        {/* Status badge */}
                        <span className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 shrink-0 font-medium ${color} ${cert.status === "expiring" ? "badge-expiring" : ""}`}>
                          {icon}{label}
                        </span>

                        {/* Actions */}
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            data-testid={`button-delete-${cert.id}`}
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              deleteMutation.mutate(cert.id);
                            }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                          <Link href={`/certifikat/${cert.id}`}>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              data-testid={`button-detail-${cert.id}`}
                            >
                              <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                            </Button>
                          </Link>
                        </div>
                      </div>

                      {/* Progress bar for expiring certs */}
                      {cert.status === "expiring" && cert.daysUntilExpiry > 0 && (
                        <div className="mt-3">
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-amber-400 progress-bar-fill rounded-full"
                              style={{ width: `${Math.max(5, (cert.daysUntilExpiry / 90) * 100)}%` }}
                            />
                          </div>
                          <p className="text-xs text-amber-600 dark:text-amber-400 mt-1">
                            Opfølgning anbefales — {cert.daysUntilExpiry} dage til udløb
                          </p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
          </div>
        )}

        {/* Info box */}
        <Card className="mt-8 bg-primary/5 border-primary/20">
          <CardContent className="py-4 px-5">
            <div className="flex gap-3">
              <div className="mt-0.5 text-primary shrink-0">
                <Shield className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-semibold text-foreground mb-1">Om certifikatstyring</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Brug appen til at holde styr på udstedere, typer, udløbsdatoer og driftsnoter for alle certifikater.
                  Det anbefales at starte fornyelse eller genudstedelse <strong>mindst 90 dage før udløb</strong>, så der er tid til
                  test, distribution og dokumentation uden driftsafbrydelser.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
