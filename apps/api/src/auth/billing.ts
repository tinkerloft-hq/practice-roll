import type { Database } from "@practice-roll/db";
import { schema } from "@practice-roll/db";

export interface PolarSubscription {
  readonly id: string;
  readonly status: string;
  readonly product_id?: string;
  readonly productId?: string;
  readonly current_period_end?: string | Date | null;
  readonly currentPeriodEnd?: string | Date | null;
  readonly customer: { readonly external_id?: string | null; readonly externalId?: string | null };
}

const statusMap = {
  active: "active",
  trialing: "trialing",
  past_due: "past_due",
  unpaid: "past_due",
  incomplete: "past_due",
  canceled: "canceled",
  incomplete_expired: "canceled",
} as const;

const isKnownStatus = (status: string): status is keyof typeof statusMap =>
  Object.hasOwn(statusMap, status);

export const syncPolarSubscription = async (db: Database, subscription: PolarSubscription) => {
  const userId = subscription.customer.external_id ?? subscription.customer.externalId;
  if (!userId) return;
  const status = isKnownStatus(subscription.status) ? statusMap[subscription.status] : "canceled";
  const periodEnd = subscription.current_period_end ?? subscription.currentPeriodEnd;
  const values = {
    userId,
    provider: "polar" as const,
    providerSubscriptionId: subscription.id,
    plan: subscription.product_id ?? subscription.productId ?? "unknown",
    status,
    currentPeriodEnd: periodEnd ? new Date(periodEnd) : null,
    updatedAt: new Date(),
  };
  await db
    .insert(schema.entitlement)
    .values(values)
    .onConflictDoUpdate({ target: schema.entitlement.providerSubscriptionId, set: values });
};
