import { db } from "@/lib/db";

export const SALES_SETTINGS_SINGLETON_ID = "default";

export async function getOrCreateSalesSettings() {
  return db.salesSettings.upsert({
    where: { id: SALES_SETTINGS_SINGLETON_ID },
    update: {},
    create: { id: SALES_SETTINGS_SINGLETON_ID },
  });
}
