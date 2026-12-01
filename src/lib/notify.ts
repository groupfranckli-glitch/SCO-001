import { createServiceClient } from "@/lib/supabase/server";
import { buildOrderMessage, postSlack, type NotifyKind, type OrderForMessage } from "@/lib/notify-core";

/**
 * Notifications Slack « au mieux » : ne bloque jamais une commande et n'échoue jamais bruyamment.
 * L'URL du webhook ne vient que de l'environnement et n'est jamais journalisée.
 */
export async function notifyOrder(kind: NotifyKind, orderId: string): Promise<void> {
  try {
    const channel = kind === "confirmed" ? "livreur" : "admin";
    const url = channel === "livreur" ? process.env.SLACK_WEBHOOK_LIVREUR : process.env.SLACK_WEBHOOK_ADMIN;
    if (!url) return;
    const db = createServiceClient();
    const { data: o } = await db
      .from("orders")
      .select("id, order_number, total_fcfa, delivery_name, delivery_phone, delivery_commune, delivery_quartier, delivery_address, delivery_landmark, delivery_notes, order_items(product_name, variant_label, quantity)")
      .eq("id", orderId)
      .maybeSingle();
    if (!o) return;
    const text = buildOrderMessage(kind, o as unknown as OrderForMessage, process.env.NEXT_PUBLIC_SITE_URL ?? "");
    await postSlack(url, text);
  } catch {
    /* silencieux : une panne Slack ne doit jamais toucher la commande */
  }
}
