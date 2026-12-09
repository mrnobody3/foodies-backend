import { randomBytes } from "node:crypto";

/**
 * Generates a 24-char hex ID (same shape as a MongoDB ObjectId),
 * matching the IDs used in the CSV seed data.
 */
export const generateId = (): string => randomBytes(12).toString("hex");

export default generateId;
