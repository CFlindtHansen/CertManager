import type { Express } from "express";
import type { Server } from "http";
import { storage } from "./storage";
import { insertCertificateSchema, insertChecklistItemSchema } from "@shared/schema";
import { z } from "zod";

// Compute dynamic status based on expiry date
function computeStatus(expiryDate: string): "active" | "expiring" | "expired" {
  const now = new Date();
  const expiry = new Date(expiryDate);
  const daysUntilExpiry = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (daysUntilExpiry < 0) return "expired";
  if (daysUntilExpiry <= 90) return "expiring";
  return "active";
}

export function registerRoutes(httpServer: Server, app: Express) {
  // GET all certificates
  app.get("/api/certificates", (_req, res) => {
    const certs = storage.getAllCertificates().map((c) => ({
      ...c,
      status: computeStatus(c.expiryDate),
      daysUntilExpiry: Math.ceil(
        (new Date(c.expiryDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
      ),
    }));
    res.json(certs);
  });

  // GET single certificate
  app.get("/api/certificates/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const cert = storage.getCertificateById(id);
    if (!cert) return res.status(404).json({ error: "Certifikat ikke fundet" });
    res.json({
      ...cert,
      status: computeStatus(cert.expiryDate),
      daysUntilExpiry: Math.ceil(
        (new Date(cert.expiryDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
      ),
    });
  });

  // POST create certificate
  app.post("/api/certificates", (req, res) => {
    const parsed = insertCertificateSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const cert = storage.createCertificate(parsed.data);
    storage.seedDefaultChecklist(cert.id, cert.provider);
    res.status(201).json(cert);
  });

  // PATCH update certificate
  app.patch("/api/certificates/:id", (req, res) => {
    const id = parseInt(req.params.id);
    const schema = insertCertificateSchema.partial();
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const updated = storage.updateCertificate(id, parsed.data);
    if (!updated) return res.status(404).json({ error: "Certifikat ikke fundet" });
    res.json(updated);
  });

  // DELETE certificate
  app.delete("/api/certificates/:id", (req, res) => {
    const id = parseInt(req.params.id);
    storage.deleteCertificate(id);
    res.status(204).send();
  });

  // GET checklist for a certificate
  app.get("/api/certificates/:id/checklist", (req, res) => {
    const id = parseInt(req.params.id);
    const items = storage.getChecklistItemsByCertificate(id);
    res.json(items);
  });

  // PATCH toggle checklist item
  app.patch("/api/checklist/:itemId", (req, res) => {
    const id = parseInt(req.params.itemId);
    const schema = z.object({ completed: z.boolean() });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const updated = storage.updateChecklistItem(id, {
      completed: parsed.data.completed,
      completedAt: parsed.data.completed ? new Date().toISOString() : undefined,
    });
    if (!updated) return res.status(404).json({ error: "Trin ikke fundet" });
    res.json(updated);
  });

  // POST add custom checklist item
  app.post("/api/certificates/:id/checklist", (req, res) => {
    const certId = parseInt(req.params.id);
    const parsed = insertChecklistItemSchema.safeParse({ ...req.body, certificateId: certId });
    if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
    const item = storage.createChecklistItem(parsed.data);
    res.status(201).json(item);
  });

  // GET reminders for a certificate
  app.get("/api/certificates/:id/reminders", (req, res) => {
    const id = parseInt(req.params.id);
    const r = storage.getRemindersByCertificate(id);
    res.json(r);
  });

  // POST acknowledge reminder
  app.post("/api/reminders/:id/acknowledge", (req, res) => {
    const id = parseInt(req.params.id);
    const updated = storage.acknowledgeReminder(id);
    if (!updated) return res.status(404).json({ error: "Påmindelse ikke fundet" });
    res.json(updated);
  });

  // POST seed demo data
  app.post("/api/seed", (_req, res) => {
    const demoData = [
      {
        name: "MitID Erhverv signeringscertifikat",
        provider: "MitID Erhverv",
        certificateType: "OCES virksomhed",
        issuedDate: "2024-02-15",
        expiryDate: "2026-02-15",
        referenceNumber: "OCES-2024-001",
        notes: "Bruges til virksomhedssignering og bevarer samme fornyelsesflow som andre certifikater i appen.",
        status: "expiring" as const,
      },
      {
        name: "SFTP integrationscertifikat",
        provider: "Sectigo",
        certificateType: "Client Authentication",
        issuedDate: "2024-04-01",
        expiryDate: "2026-04-01",
        referenceNumber: "SFTP-2024-042",
        notes: "Anvendes til filudveksling med ekstern partner.",
        status: "active" as const,
      },
      {
        name: "E-mail signeringscertifikat",
        provider: "DigiCert",
        certificateType: "S/MIME",
        issuedDate: "2024-06-10",
        expiryDate: "2026-06-10",
        referenceNumber: "MAIL-2024-198",
        notes: "Beskytter signering af udgående kundekommunikation.",
        status: "active" as const,
      },
      {
        name: "Intern serviceidentitet",
        provider: "Microsoft CA",
        certificateType: "Code Signing",
        issuedDate: "2024-09-20",
        expiryDate: "2026-09-20",
        referenceNumber: "CODE-2024-077",
        notes: "Bruges til signering af interne releases og scripts.",
        status: "active" as const,
      },
    ];

    const created = demoData.map((d) => {
      const cert = storage.createCertificate(d);
      storage.seedDefaultChecklist(cert.id, cert.provider);
      return cert;
    });

    res.status(201).json({ message: "Demo-data oprettet", count: created.length });
  });
}
