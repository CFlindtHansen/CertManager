import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Link } from "wouter";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useTheme } from "@/components/ThemeProvider";
import LogoutButton from "@/components/LogoutButton";
import {
  ArrowLeft, Shield, CheckCircle2, AlertTriangle, XCircle,
  Clock, Sun, Moon, Info, ChevronDown, ChevronUp, Building2,
  Database, Mail, CreditCard, ExternalLink
} from "lucide-react";
import type { Certificate, ChecklistItem } from "@shared/schema";
import { useParams } from "wouter";

type CertWithStatus = Certificate & { status: "active" | "expiring" | "expired" | "renewed"; daysUntilExpiry: number };

const CATEGORY_LABELS: Record<string, string> = {
  lifecycle: "Livscyklus",
  provider: "Udsteder",
  delivery: "Distribution",
  compliance: "Dokumentation",
};

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  lifecycle: <Shield className="w-3.5 h-3.5" />,
  provider: <Building2 className="w-3.5 h-3.5" />,
  delivery: <Database className="w-3.5 h-3.5" />,
  compliance: <Info className="w-3.5 h-3.5" />,
};

const EXTERNAL_LINKS: Record<string, { label: string; url: string }[]> = {
  mitid_erhverv: [
    { label: "MitID Erhverv", url: "https://www.mitid-erhverv.dk/" },
    { label: "MitID Erhverv support", url: "https://www.mitid-erhverv.dk/hjaelp/" },
  ],
  nets_danid: [
    { label: "Nets DanID", url: "https://www.nets.eu/dk-da/Pages/default.aspx" },
  ],
  globalsign: [
    { label: "GlobalSign support", url: "https://support.globalsign.com/" },
    { label: "GlobalSign certificate lifecycle", url: "https://www.globalsign.com/en/resources" },
  ],
  digicert: [
    { label: "DigiCert documentation", url: "https://docs.digicert.com/" },
    { label: "DigiCert lifecycle manager", url: "https://www.digicert.com/" },
  ],
  sectigo: [
    { label: "Sectigo support", url: "https://support.sectigo.com/" },
    { label: "Sectigo knowledge base", url: "https://sectigo.com/resources-library" },
  ],
  microsoft_ca: [
    { label: "Microsoft PKI guidance", url: "https://learn.microsoft.com/" },
  ],
  intern_ca: [
    { label: "Intern CA runbook", url: "https://example.invalid/internal-ca-runbook" },
  ],
};

function statusBanner(status: string, days: number) {
  if (status === "expired") return {
    bg: "bg-red-50 border-red-200 dark:bg-red-950/30 dark:border-red-900",
    text: "text-red-700 dark:text-red-400",
    icon: <XCircle className="w-5 h-5" />,
    title: "Certifikat er udløbet",
    desc: "Dette certifikat er ikke længere gyldigt. Genudsted eller erstat det hurtigst muligt for at undga driftsforstyrrelser.",
  };
  if (status === "expiring") return {
    bg: "bg-amber-50 border-amber-200 dark:bg-amber-950/30 dark:border-amber-900",
    text: "text-amber-700 dark:text-amber-400",
    icon: <AlertTriangle className="w-5 h-5" />,
    title: `Udløber om ${days} dage`,
    desc: "Start fornyelse eller genudstedelse nu. Gennemfor tjeklisten for at sikre en kontrolleret overgang.",
  };
  return {
    bg: "bg-green-50 border-green-200 dark:bg-green-950/30 dark:border-green-900",
    text: "text-green-700 dark:text-green-400",
    icon: <CheckCircle2 className="w-5 h-5" />,
    title: `Aktivt certifikat - ${days} dage til udlob`,
    desc: "Certifikatet er gyldigt. Planlaeg opfolgning i god tid inden udlob.",
  };
}

function RenewalTimeline({ expiryDate, daysUntilExpiry }: { expiryDate: string; daysUntilExpiry: number }) {
  const milestones = [
    { days: 90, label: "Start fornyelse", desc: "Bekraeft bestillings- eller genudstedelsesproces hos udstederen", done: daysUntilExpiry <= 90 },
    { days: 60, label: "Klargor materiale", desc: "Hent certifikat, kaede og eventuelle noegler til testmiljo", done: daysUntilExpiry <= 60 },
    { days: 30, label: "Opdater systemer", desc: "Installer certifikatet i alle beroerte miljoer og integrationer", done: daysUntilExpiry <= 30 },
    { days: 14, label: "Verifikation", desc: "Test, overvaag og bekraeft at alt fungerer som forventet", done: daysUntilExpiry <= 14 },
    { days: 0, label: "Udløb", desc: new Date(expiryDate).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" }), done: daysUntilExpiry <= 0 },
  ];

  // Calculate dates for each milestone
  const expiry = new Date(expiryDate);

  return (
    <div className="relative pl-6">
      <div className="absolute left-2.5 top-0 bottom-0 w-0.5 bg-border" />
      <div className="space-y-4">
        {milestones.map((m, i) => {
          const mDate = new Date(expiry);
          mDate.setDate(mDate.getDate() - m.days);
          const isNow = i === 0 ? daysUntilExpiry <= 90 && daysUntilExpiry > 60 :
                        i === 1 ? daysUntilExpiry <= 60 && daysUntilExpiry > 30 :
                        i === 2 ? daysUntilExpiry <= 30 && daysUntilExpiry > 14 :
                        i === 3 ? daysUntilExpiry <= 14 && daysUntilExpiry > 0 :
                        daysUntilExpiry <= 0;

          return (
            <div key={m.days} className="relative flex items-start gap-3">
              <div className={`absolute -left-6 mt-0.5 w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                m.done ? "bg-primary border-primary" :
                isNow ? "bg-amber-400 border-amber-400 ring-2 ring-amber-200 dark:ring-amber-900" :
                "bg-background border-border"
              }`}>
                {m.done && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <p className={`text-sm font-medium ${m.done ? "text-primary" : "text-foreground"}`}>{m.label}</p>
                  {isNow && <span className="text-xs bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-full">Aktuel fase</span>}
                </div>
                <p className="text-xs text-muted-foreground">{m.desc}</p>
                <p className="text-xs text-muted-foreground/70 mt-0.5">
                  {m.days > 0 ? mDate.toLocaleDateString("da-DK", { day: "numeric", month: "short" }) : m.desc}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ChecklistSection({ certId }: { certId: number }) {
  const { toast } = useToast();
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set(["generelt", "mitid_erhverv"]));

  const { data: items = [], isLoading } = useQuery<ChecklistItem[]>({
    queryKey: ["/api/certificates", certId, "checklist"],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/certificates/${certId}/checklist`);
      return res.json();
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ itemId, completed }: { itemId: number; completed: boolean }) =>
      apiRequest("PATCH", `/api/checklist/${itemId}`, { completed }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/certificates", certId, "checklist"] });
    },
    onError: () => toast({ title: "Fejl", description: "Kunne ikke opdatere trin.", variant: "destructive" }),
  });

  // Group by category
  const grouped = items.reduce<Record<string, ChecklistItem[]>>((acc, item) => {
    if (!acc[item.category]) acc[item.category] = [];
    acc[item.category].push(item);
    return acc;
  }, {});

  const totalItems = items.length;
  const completedItems = items.filter((i) => i.completed).length;
  const progressPct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;

  const toggleCategory = (cat: string) => {
    setExpandedCategories((prev) => {
      const next = new Set(prev);
      next.has(cat) ? next.delete(cat) : next.add(cat);
      return next;
    });
  };

  if (isLoading) return <div className="space-y-2">{[1, 2, 3].map((i) => <div key={i} className="h-12 bg-muted animate-pulse rounded" />)}</div>;

  return (
    <div className="space-y-4">
      {/* Progress */}
      <div className="flex items-center gap-3 mb-2">
        <Progress value={progressPct} className="flex-1 h-2" data-testid="checklist-progress" />
        <span className="text-sm font-semibold text-foreground tabular-nums">{completedItems}/{totalItems}</span>
        <span className="text-xs text-muted-foreground">{progressPct}%</span>
      </div>

      {Object.entries(grouped).map(([category, categoryItems]) => {
        const catCompleted = categoryItems.filter((i) => i.completed).length;
        const isExpanded = expandedCategories.has(category);
        const allDone = catCompleted === categoryItems.length;

        return (
          <Card key={category} className={allDone ? "border-green-200 dark:border-green-900" : ""}>
            <button
              className="w-full px-4 py-3 flex items-center justify-between text-left"
              data-testid={`button-toggle-category-${category}`}
              onClick={() => toggleCategory(category)}
            >
              <div className="flex items-center gap-2">
                <span className={`${allDone ? "text-green-600 dark:text-green-400" : "text-muted-foreground"}`}>
                  {CATEGORY_ICONS[category] || <Shield className="w-3.5 h-3.5" />}
                </span>
                <span className="text-sm font-medium text-foreground">
                  {CATEGORY_LABELS[category] || category}
                </span>
                <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                  allDone ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" :
                  "bg-muted text-muted-foreground"
                }`}>
                  {catCompleted}/{categoryItems.length}
                </span>
              </div>
              {isExpanded ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
            </button>

            {isExpanded && (
              <div className="px-4 pb-3 space-y-2 border-t border-border pt-2">
                {categoryItems.map((item) => (
                  <div
                    key={item.id}
                    data-testid={`checklist-item-${item.id}`}
                    className={`checklist-item flex items-start gap-3 p-2 rounded-lg ${item.completed ? "completed bg-muted/40" : "hover:bg-muted/20"} transition-colors`}
                  >
                    <Checkbox
                      id={`item-${item.id}`}
                      checked={item.completed}
                      onCheckedChange={(checked) =>
                        toggleMutation.mutate({ itemId: item.id, completed: !!checked })
                      }
                      className="mt-0.5 shrink-0"
                      data-testid={`checkbox-item-${item.id}`}
                    />
                    <div className="flex-1 min-w-0">
                      <label
                        htmlFor={`item-${item.id}`}
                        className={`text-sm font-medium cursor-pointer ${item.completed ? "line-through text-muted-foreground" : "text-foreground"}`}
                      >
                        {item.title}
                      </label>
                      {item.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.description}</p>
                      )}
                    </div>
                    {item.completed && item.completedAt && (
                      <span className="text-xs text-muted-foreground/60 shrink-0">
                        {new Date(item.completedAt).toLocaleDateString("da-DK", { day: "numeric", month: "short" })}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}

export default function CertificateDetail() {
  const { id } = useParams<{ id: string }>();
  const certId = parseInt(id);
  const { theme, toggleTheme } = useTheme();

  const { data: cert, isLoading } = useQuery<CertWithStatus>({
    queryKey: ["/api/certificates", certId],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/certificates/${certId}`);
      return res.json();
    },
  });

  if (isLoading) return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );

  if (!cert) return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-3">
      <p className="text-muted-foreground">Certifikat ikke fundet</p>
      <Link href="/"><Button variant="outline">Tilbage til oversigt</Button></Link>
    </div>
  );

  const banner = statusBanner(cert.status, cert.daysUntilExpiry);
  const providerKey = cert.provider.toLowerCase().replace(/\s+/g, "_").replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a");
  const links = EXTERNAL_LINKS[providerKey] || [];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b border-border">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/">
              <Button variant="ghost" size="icon" className="h-8 w-8" data-testid="button-back">
                <ArrowLeft className="w-4 h-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-sm font-semibold text-foreground leading-tight truncate max-w-xs">{cert.name}</h1>
              <p className="text-xs text-muted-foreground">{cert.provider} · {cert.certificateType}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <LogoutButton />
            <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label="Skift tema">
              {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6">
        {/* Status banner */}
        <div className={`rounded-xl border p-4 mb-6 flex items-start gap-3 ${banner.bg}`}>
          <span className={banner.text}>{banner.icon}</span>
          <div>
            <p className={`text-sm font-semibold ${banner.text}`}>{banner.title}</p>
            <p className={`text-xs mt-0.5 ${banner.text} opacity-80`}>{banner.desc}</p>
          </div>
        </div>

        {/* Metadata */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
          {[
            { label: "Certifikattype", value: cert.certificateType },
            { label: "Udsteder", value: cert.provider },
            { label: "Udstedt", value: new Date(cert.issuedDate).toLocaleDateString("da-DK") },
            { label: "Udløber", value: new Date(cert.expiryDate).toLocaleDateString("da-DK") },
          ].map(({ label, value }) => (
            <Card key={label}>
              <CardContent className="py-3 px-4">
                <p className="text-xs text-muted-foreground mb-0.5">{label}</p>
                <p className="text-sm font-semibold text-foreground">{value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {cert.referenceNumber && (
          <p className="text-xs text-muted-foreground mb-6">
            <span className="font-medium">Reference:</span> {cert.referenceNumber}
            {cert.notes && <span className="ml-3">{cert.notes}</span>}
          </p>
        )}

        <Tabs defaultValue="checklist" className="w-full">
          <TabsList className="w-full mb-4" data-testid="cert-tabs">
            <TabsTrigger value="checklist" className="flex-1">Fornyelsestjekliste</TabsTrigger>
            <TabsTrigger value="timeline" className="flex-1">Tidslinje</TabsTrigger>
            <TabsTrigger value="links" className="flex-1">Nyttige links</TabsTrigger>
          </TabsList>

          <TabsContent value="checklist">
            <ChecklistSection certId={certId} />
          </TabsContent>

          <TabsContent value="timeline">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary" />
                  Certifikatlivscyklus
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RenewalTimeline expiryDate={cert.expiryDate} daysUntilExpiry={cert.daysUntilExpiry} />
              </CardContent>
            </Card>

            {/* Reminder guide */}
            <Card className="mt-4 bg-primary/5 border-primary/20">
              <CardContent className="py-4 px-5 space-y-2">
                <p className="text-xs font-semibold text-foreground">Anbefalede påmindelsestidspunkter</p>
                <div className="space-y-1.5">
                  {[
                    { label: "90 dage", desc: "Start bestilling eller genudstedelse", urgent: false },
                    { label: "60 dage", desc: "Klargor materiale og test", urgent: false },
                    { label: "30 dage", desc: "Opdater alle beroerte systemer", urgent: true },
                    { label: "14 dage", desc: "Gennemfor endelig verifikation", urgent: true },
                    { label: "7 dage", desc: "Forbered rollback eller noedberedskab", urgent: true },
                  ].map(({ label, desc, urgent }) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${urgent ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"}`}>
                        -{label}
                      </span>
                      <span className="text-xs text-muted-foreground">{desc}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="links">
            <div className="space-y-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-primary" />
                    Generelle ressourcer
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    { label: "OWASP Transport Layer Protection", url: "https://cheatsheetseries.owasp.org/" },
                    { label: "Mozilla SSL Configuration Generator", url: "https://ssl-config.mozilla.org/" },
                  ].map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 text-sm text-primary hover:underline"
                      data-testid={`link-external-${link.label.replace(/\s/g, "-").toLowerCase()}`}
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      {link.label}
                    </a>
                  ))}
                  <div className="pt-2 border-t border-border">
                    <p className="text-xs font-medium text-foreground mb-2">Generel huskeliste:</p>
                    <ol className="space-y-1.5 text-xs text-muted-foreground list-decimal list-inside">
                      <li>Bekraeft fornyelseskrav hos udsteder eller intern CA</li>
                      <li>Dokumenter hvor certifikatet bruges i infrastruktur og integrationer</li>
                      <li>Test installation, trust chain og eventuel klientautentifikation</li>
                      <li>Planlaeg rollout, overvagning og rollback</li>
                      <li>Opdater reference, noter og ny udlobsdato efter gennemfort skifte</li>
                    </ol>
                  </div>
                </CardContent>
              </Card>

              {links.length > 0 && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2">
                      {CATEGORY_ICONS[providerKey] || <Shield className="w-4 h-4" />}
                      {cert.provider} — Ressourcer
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {links.map((link) => (
                      <a
                        key={link.url}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-sm text-primary hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                        {link.label}
                      </a>
                    ))}
                  </CardContent>
                </Card>
              )}

              <Card className="bg-muted/30">
                <CardContent className="py-4 px-5">
                  <div className="flex gap-2">
                    <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-medium text-foreground mb-1">Certifikattyper</p>
                      <dl className="space-y-1 text-xs text-muted-foreground">
                        <div><dt className="inline font-semibold">OCES</dt><dd className="inline"> — Kan bruges til virksomhed, medarbejder og funktionscertifikater med samme opfolgning og tjekliste som andre certifikater i appen</dd></div>
                        <br />
                        <div><dt className="inline font-semibold">TLS/SSL</dt><dd className="inline"> — Beskytter HTTPS, load balancers og offentlige endpoints</dd></div>
                        <br />
                        <div><dt className="inline font-semibold">Client Authentication</dt><dd className="inline"> — Bruges til mTLS, SFTP eller anden klientidentitet</dd></div>
                        <br />
                        <div><dt className="inline font-semibold">Code Signing / S/MIME</dt><dd className="inline"> — Bruges til signering af software, scripts eller e-mail</dd></div>
                      </dl>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
