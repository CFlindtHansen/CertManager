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
  seedDefaultChecklist(certId: number, system: string): void;

  // Reminders
  getRemindersByCertificate(certId: number): Reminder[];
  acknowledgeReminder(id: number): Reminder | undefined;
  upsertReminder(data: InsertReminder): Reminder;
}

// Default checklist templates per system
const DEFAULT_CHECKLIST: Record<string, { category: string; title: string; description: string }[]> = {
  generelt: [
    { category: "generelt", title: "Verificér udløbsdato i MitID Erhverv", description: "Log ind på MitID Erhverv og find certifikatets udløbsdato under 'Certifikater'." },
    { category: "generelt", title: "Bestil fornyet certifikat (90 dage før udløb)", description: "Gå til MitID Erhverv → Certifikater → Bestil nyt certifikat. Vælg OCES3-type (FOCES3/VOCES3/MOCES3)." },
    { category: "generelt", title: "Download nyt certifikat (.p12)", description: "Hent det nye certifikat i PKCS#12-format (.p12) fra MitID Erhverv inden installering." },
    { category: "generelt", title: "Test nyt certifikat i testmiljø", description: "Verificér at det nye certifikat virker i testmiljøet inden produktionsskift." },
    { category: "generelt", title: "Opdatér certifikat i produktionssystem", description: "Erstat det gamle certifikat med det nye i det relevante systems konfiguration." },
    { category: "generelt", title: "Notér ny serienummer og udløbsdato", description: "Registrér det nye certifikats serienummer og udløbsdato i dette system." },
  ],
  mitid_erhverv: [
    { category: "mitid_erhverv", title: "Log ind på MitID Erhverv", description: "Gå til erhverv.mitid.dk og log ind med medarbejder- eller virksomhedsidentifikation." },
    { category: "mitid_erhverv", title: "Naviger til Certifikater", description: "Under 'Administration' → 'Certifikater' finder du alle aktive OCES3-certifikater." },
    { category: "mitid_erhverv", title: "Kontrollér certifikattype", description: "FOCES3 = Funktionscertifikat (system-til-system). VOCES3 = Virksomhedscertifikat. MOCES3 = Medarbejdercertifikat." },
    { category: "mitid_erhverv", title: "Angiv CVR-nummer og kontaktperson", description: "Under bestillingen skal CVR-nummer og ansvarlig kontaktperson registreres korrekt." },
    { category: "mitid_erhverv", title: "Gennemfør signering med MitID", description: "Bestillingen skal signeres med en gyldigt MitID. Hav MitID-appen klar." },
    { category: "mitid_erhverv", title: "Modtag certifikat og adgangskode", description: "Certifikat sendes via sikker mail. Adgangskode til .p12-filen sendes separat til kontaktperson." },
  ],
  datafordeler: [
    { category: "datafordeler", title: "Log ind på Datafordeleren (selvbetjening)", description: "Gå til datafordeler.dk/selvbetjening og log ind med det eksisterende OCES3-certifikat." },
    { category: "datafordeler", title: "Registrér nyt certifikat under 'Brugere'", description: "Under din tjenesteaftale → Brugere → Tilføj certifikat. Indsæt certifikatets public key (PEM-format)." },
    { category: "datafordeler", title: "Aktivér det nye certifikat", description: "Verificér at det nye certifikat er aktiveret og har de korrekte rettigheder til de ønskede dataprodukter." },
    { category: "datafordeler", title: "Test API-kald med nyt certifikat", description: "Foretag et test-API-kald (fx til Grunddataregistret) for at bekræfte at autentifikation virker." },
    { category: "datafordeler", title: "Fjern det gamle certifikat", description: "Når nyt certifikat er verificeret, slet det gamle fra Datafordeleren for at undgå sikkerhedsrisici." },
  ],
  digital_post: [
    { category: "digital_post", title: "Log ind på Digital Post administrationsmodul", description: "Gå til Digital Post løsningsplatform og log ind som administrator med OCES3-certifikat." },
    { category: "digital_post", title: "Opdatér certifikat i systemintegration", description: "Under 'Integration' → 'Certifikater' uploades det nye OCES3-certifikat til afsendelsesautentifikation." },
    { category: "digital_post", title: "Verificér CVR og afsenderautorisation", description: "Kontrollér at CVR-nummeret er korrekt tilknyttet og at afsenderrollen er aktiv." },
    { category: "digital_post", title: "Test afsendelse af Digital Post", description: "Send en testbesked til en intern testmodtager for at bekræfte at signering og kryptering virker." },
    { category: "digital_post", title: "Opdatér serviceaftale hos Digitaliseringsstyrelsen", description: "Hvis certifikatet er tilknyttet en serviceaftale, skal ændringen anmeldes til Digitaliseringsstyrelsen." },
  ],
  tinglysning: [
    { category: "tinglysning", title: "Log ind på tinglysning.dk med eksisterende certifikat", description: "Verificér adgang til Tinglysningsretten via tinglysning.dk med det nuværende certifikat." },
    { category: "tinglysning", title: "Kontakt Tinglysningsretten om certifikatskift", description: "Ring eller skriv til Tinglysningsrettens support (70 20 00 09) og informér om forestående certifikatopdatering." },
    { category: "tinglysning", title: "Opdatér certifikat i tinglysningssystemet", description: "Upload det nye certifikat via tinglysning.dk → 'Mine certifikater' → 'Tilknyt nyt certifikat'." },
    { category: "tinglysning", title: "Gennemfør testanmeldelse", description: "Foretag en testanmeldelse (fx en simple annotation) for at bekræfte at det nye certifikat fungerer." },
    { category: "tinglysning", title: "Opdatér systemintegration (hvis relevant)", description: "Hvis tinglysning sker via systemintegration (API), opdatér certifikatkonfigurationen i det tekniske system." },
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

  seedDefaultChecklist(certId: number, system: string): void {
    // Always include general steps
    const allSteps = [...DEFAULT_CHECKLIST.generelt, ...DEFAULT_CHECKLIST.mitid_erhverv];

    // Add system-specific steps
    const systemKey = system.toLowerCase().replace(/\s+/g, "_").replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a");
    if (DEFAULT_CHECKLIST[systemKey]) {
      allSteps.push(...DEFAULT_CHECKLIST[systemKey]);
    } else if (system.toLowerCase().includes("datafordeler")) {
      allSteps.push(...DEFAULT_CHECKLIST.datafordeler);
    } else if (system.toLowerCase().includes("digital post")) {
      allSteps.push(...DEFAULT_CHECKLIST.digital_post);
    } else if (system.toLowerCase().includes("tinglysn")) {
      allSteps.push(...DEFAULT_CHECKLIST.tinglysning);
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
