import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, asc } from "drizzle-orm";
import fs from "node:fs";
import path from "node:path";
import {
  certificates, checklistItems, reminders,
  type Certificate, type InsertCertificate,
  type ChecklistItem, type InsertChecklistItem,
  type Reminder, type InsertReminder,
} from "@shared/schema";

const defaultDbPath =
  process.env.NODE_ENV === "production" ? "/data/oces3.db" : "oces3.db";
const dbPath = process.env.DB_PATH || defaultDbPath;

const dbDir = path.dirname(dbPath);
if (dbDir && dbDir !== "." && !fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const sqlite = new Database(dbPath);
export const db = drizzle(sqlite);

// Create tables
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS certificates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    system TEXT NOT NULL,
    cert_type TEXT NOT NULL,
    issued_date TEXT NOT NULL,
    expiry_date TEXT NOT NULL,
    serial_number TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'active'
  );
  CREATE TABLE IF NOT EXISTS checklist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    certificate_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    completed INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS reminders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    certificate_id INTEGER NOT NULL,
    reminder_type TEXT NOT NULL,
    acknowledged_at TEXT
  );
`);

export interface IStorage {
  // Certificates
  getAllCertificates(): Certificate[];
  getCertificateById(id: number): Certificate | undefined;
  createCertificate(data: InsertCertificate): Certificate;
  updateCertificate(id: number, data: Partial<InsertCertificate>): Certificate | undefined;
  deleteCertificate(id: number): void;

  // Checklist Items
  getChecklistItemsByCertificate(certId: number): ChecklistItem[];
  createChecklistItem(data: InsertChecklistItem): ChecklistItem;
  updateChecklistItem(id: number, data: Partial<InsertChecklistItem>): ChecklistItem | undefined;
  deleteChecklistItemsByCertificate(certId: number): void;
  seedDefaultChecklist(certId: number, provider: string): void;

  // Reminders
  getRemindersByCertificate(certId: number): Reminder[];
  acknowledgeReminder(id: number): Reminder | undefined;
  upsertReminder(data: InsertReminder): Reminder;
}

// Default checklist templates for certificate lifecycle tasks.
const DEFAULT_CHECKLIST: Record<string, { category: string; title: string; description: string }[]> = {
  lifecycle: [
    { category: "lifecycle", title: "Bekræft udløbsdato og ejer", description: "Verificér certifikatets udløbsdato, tekniske ejer og forretningsansvarlige." },
    { category: "lifecycle", title: "Bestil eller udsted erstatningscertifikat", description: "Start fornyelse eller genudstedelse hos den relevante certifikatudsteder i god tid." },
    { category: "lifecycle", title: "Eksportér og opbevar materiale sikkert", description: "Hent certifikat, kæde og private nøgler i det nødvendige format og opbevar dem sikkert." },
    { category: "lifecycle", title: "Test i ikke-produktionsmiljø", description: "Verificér installation og handshake i et sikkert test- eller stagingmiljø før produktion." },
    { category: "lifecycle", title: "Rul ud i produktion", description: "Opdatér de relevante systemer, endpoints eller integrationskomponenter med det nye certifikat." },
    { category: "lifecycle", title: "Dokumentér ændringen", description: "Registrér reference, udsteder, udløbsdato og eventuelle driftsnoter i systemet." },
  ],
  delivery: [
    { category: "delivery", title: "Distribuér certifikatet til alle berørte systemer", description: "Sørg for at certifikatet er installeret i alle load balancers, tjenester, job-agenter eller klienter der bruger det." },
    { category: "delivery", title: "Bekræft afhængigheder og kæder", description: "Kontrollér at intermediate/root certificates og eventuelle trust stores er opdaterede." },
  ],
  compliance: [
    { category: "compliance", title: "Opdatér dokumentation og overvågning", description: "Registrér ændringen i runbooks, CMDB eller anden dokumentation og bekræft at overvågning/alarm dækker den nye udløbsdato." },
    { category: "compliance", title: "Arkivér eller tilbagekald gammel identitet", description: "Deaktivér eller tilbagekald det gamle certifikat når overgangen er verificeret og sikker." },
  ],
};

class StorageImpl implements IStorage {
  getAllCertificates(): Certificate[] {
    return db.select().from(certificates).all();
  }

  getCertificateById(id: number): Certificate | undefined {
    return db.select().from(certificates).where(eq(certificates.id, id)).get();
  }

  createCertificate(data: InsertCertificate): Certificate {
    return db.insert(certificates).values(data).returning().get();
  }

  updateCertificate(id: number, data: Partial<InsertCertificate>): Certificate | undefined {
    return db.update(certificates).set(data).where(eq(certificates.id, id)).returning().get();
  }

  deleteCertificate(id: number): void {
    db.delete(checklistItems).where(eq(checklistItems.certificateId, id)).run();
    db.delete(reminders).where(eq(reminders.certificateId, id)).run();
    db.delete(certificates).where(eq(certificates.id, id)).run();
  }

  getChecklistItemsByCertificate(certId: number): ChecklistItem[] {
    return db.select().from(checklistItems)
      .where(eq(checklistItems.certificateId, certId))
      .orderBy(asc(checklistItems.sortOrder))
      .all();
  }

  createChecklistItem(data: InsertChecklistItem): ChecklistItem {
    return db.insert(checklistItems).values(data).returning().get();
  }

  updateChecklistItem(id: number, data: Partial<InsertChecklistItem>): ChecklistItem | undefined {
    return db.update(checklistItems).set(data).where(eq(checklistItems.id, id)).returning().get();
  }

  deleteChecklistItemsByCertificate(certId: number): void {
    db.delete(checklistItems).where(eq(checklistItems.certificateId, certId)).run();
  }

  seedDefaultChecklist(certId: number, provider: string): void {
    const allSteps = [
      ...DEFAULT_CHECKLIST.lifecycle,
      ...DEFAULT_CHECKLIST.delivery,
      ...DEFAULT_CHECKLIST.compliance,
    ];

    if (provider.trim()) {
      allSteps.splice(1, 0, {
        category: "provider",
        title: `Bekræft fornyelsesproces hos ${provider}`,
        description: `Gennemgå ${provider}s krav til genudstedelse, validering og eksportformat før fornyelsen påbegyndes.`,
      });
    }

    allSteps.forEach((step, index) => {
      db.insert(checklistItems).values({
        certificateId: certId,
        category: step.category,
        title: step.title,
        description: step.description,
        completed: false,
        sortOrder: index,
      }).run();
    });
  }

  getRemindersByCertificate(certId: number): Reminder[] {
    return db.select().from(reminders).where(eq(reminders.certificateId, certId)).all();
  }

  acknowledgeReminder(id: number): Reminder | undefined {
    return db.update(reminders)
      .set({ acknowledgedAt: new Date().toISOString() })
      .where(eq(reminders.id, id))
      .returning().get();
  }

  upsertReminder(data: InsertReminder): Reminder {
    return db.insert(reminders).values(data).returning().get();
  }
}

export const storage = new StorageImpl();
