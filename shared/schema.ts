import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Certifikater (OCES3 — NemID/MitID Erhverv)
export const certificates = sqliteTable("certificates", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),           // Certifikatets navn / formål
  system: text("system").notNull(),        // fx "Datafordeleren", "Digital Post", "Tinglysningen"
  certType: text("cert_type").notNull(),   // "FOCES3" | "VOCES3" | "MOCES3"
  issuedDate: text("issued_date").notNull(), // ISO date: "2023-03-15"
  expiryDate: text("expiry_date").notNull(), // ISO date: "2026-03-15"
  serialNumber: text("serial_number"),
  notes: text("notes"),
  status: text("status").notNull().default("active"), // "active" | "expiring" | "expired" | "renewed"
});

export const insertCertificateSchema = createInsertSchema(certificates).omit({ id: true });
export type InsertCertificate = z.infer<typeof insertCertificateSchema>;
export type Certificate = typeof certificates.$inferSelect;

// Tjekliste-trin per certifikat (bestilling i MitID Erhverv + integration)
export const checklistItems = sqliteTable("checklist_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  certificateId: integer("certificate_id").notNull(),
  category: text("category").notNull(), // "mitid_erhverv" | "datafordeler" | "digital_post" | "tinglysning" | "generelt"
  title: text("title").notNull(),
  description: text("description"),
  completed: integer("completed", { mode: "boolean" }).notNull().default(false),
  completedAt: text("completed_at"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const insertChecklistItemSchema = createInsertSchema(checklistItems).omit({ id: true });
export type InsertChecklistItem = z.infer<typeof insertChecklistItemSchema>;
export type ChecklistItem = typeof checklistItems.$inferSelect;

// Påmindelseslog
export const reminders = sqliteTable("reminders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  certificateId: integer("certificate_id").notNull(),
  reminderType: text("reminder_type").notNull(), // "90_days" | "60_days" | "30_days" | "14_days" | "7_days"
  acknowledgedAt: text("acknowledged_at"),
});

export const insertReminderSchema = createInsertSchema(reminders).omit({ id: true });
export type InsertReminder = z.infer<typeof insertReminderSchema>;
export type Reminder = typeof reminders.$inferSelect;
