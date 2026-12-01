export type NotifyKind = "new_order" | "confirmed" | "delivered";

export type OrderForMessage = {
  id: string;
  order_number: string;
  total_fcfa: number;
  delivery_name: string;
  delivery_phone: string;
  delivery_commune: string;
  delivery_quartier?: string | null;
  delivery_address: string;
  delivery_landmark?: string | null;
  delivery_notes?: string | null;
  order_items?: { product_name: string; variant_label: string | null; quantity: number }[];
};

const fcfa = (n: number) => `${new Intl.NumberFormat("fr-FR").format(n).replace(/[  ]/g, " ")} FCFA`;
/** Évite qu'un texte client déclenche @channel, liens ou mise en forme Slack. */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/[*_~`]/g, "").slice(0, 300);

export function buildOrderMessage(kind: NotifyKind, o: OrderForMessage, siteUrl: string): string {
  const base = siteUrl.replace(/\/$/, "");
  const items = (o.order_items ?? []).map((i) => `• ${i.quantity} × ${esc(i.product_name)}${i.variant_label ? ` (${esc(i.variant_label)})` : ""}`).join("\n");
  const where = [o.delivery_commune, o.delivery_quartier, o.delivery_address].filter(Boolean).map((x) => esc(String(x))).join(", ");
  const landmark = o.delivery_landmark ? `\nRepère : ${esc(o.delivery_landmark)}` : "";
  const adminLink = base ? `<${base}/admin/commandes/${encodeURIComponent(o.order_number)}|Ouvrir la commande>` : "";
  const courierLink = base ? `<${base}/livreur|Ouvrir mes livraisons>` : "";
  if (kind === "new_order") {
    const notes = o.delivery_notes ? `\nNote : ${esc(o.delivery_notes)}` : "";
    return `🛒 *Nouvelle commande ${esc(o.order_number)}*\nClient : ${esc(o.delivery_name)} — ${esc(o.delivery_phone)}\nAdresse : ${where}${landmark}${notes}\n${items}\n*Total : ${fcfa(o.total_fcfa)}* — paiement à la livraison\n${adminLink}`.trim();
  }
  if (kind === "confirmed") {
    return `🚚 *Commande ${esc(o.order_number)} à livrer*\nClient : ${esc(o.delivery_name)} — ${esc(o.delivery_phone)}\nAdresse : ${where}${landmark}\n${items}\n*À encaisser : ${fcfa(o.total_fcfa)}*\n${courierLink}`.trim();
  }
  return `✅ *Commande ${esc(o.order_number)} livrée et encaissée*\nClient : ${esc(o.delivery_name)}\nMontant : ${fcfa(o.total_fcfa)}\n${adminLink}`.trim();
}

export const isSlackUrl = (u: string) => /^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9/_-]+$/.test(u);

/** POST avec délai court et une relance. Ne lève jamais d'exception. */
export async function postSlack(url: string, text: string, f: typeof fetch = fetch): Promise<boolean> {
  if (!isSlackUrl(url)) return false;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await f(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(4000),
      });
      if (r.ok) return true;
      if (r.status < 500 && r.status !== 429) return false;
    } catch {
      /* relance */
    }
  }
  return false;
}
