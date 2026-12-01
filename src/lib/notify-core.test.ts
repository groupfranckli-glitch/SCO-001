import { describe, expect, it, vi } from "vitest";
import { buildOrderMessage, isSlackUrl, postSlack, type OrderForMessage } from "./notify-core";

const order: OrderForMessage = {
  id: "1", order_number: "SP-0042", total_fcfa: 25000, delivery_name: "Awa <!channel> *K*", delivery_phone: "0700000000",
  delivery_commune: "Cocody", delivery_quartier: "Angré", delivery_address: "Rue 12", delivery_landmark: "Pharmacie",
  order_items: [{ product_name: "Kit NexPOD", variant_label: "Noir · Mango Ice", quantity: 2 }],
};
const SLACK = "https://hooks.slack.com/services/T000/B000/XXXX";

describe("notify-core", () => {
  it("message nouvelle commande", () => {
    const m = buildOrderMessage("new_order", order, "https://x.test/");
    expect(m).toContain("Nouvelle commande SP-0042");
    expect(m).toContain("2 × Kit NexPOD");
    expect(m).toContain("25 000 FCFA");
    expect(m).toContain("https://x.test/admin/commandes/SP-0042");
    expect(m).not.toContain("<!channel>");
  });
  it("message livreur et livraison", () => {
    expect(buildOrderMessage("confirmed", order, "https://x.test")).toContain("À encaisser : 25 000 FCFA");
    expect(buildOrderMessage("confirmed", order, "https://x.test")).toContain("https://x.test/livreur");
    expect(buildOrderMessage("delivered", order, "https://x.test")).toContain("livrée et encaissée");
  });
  it("valide l'URL du webhook", () => {
    expect(isSlackUrl(SLACK)).toBe(true);
    expect(isSlackUrl("https://evil.test/services/a/b")).toBe(false);
    expect(isSlackUrl("http://hooks.slack.com/services/a")).toBe(false);
  });
  it("relance une fois sur 500 puis réussit", async () => {
    const f = vi.fn().mockResolvedValueOnce({ ok: false, status: 500 }).mockResolvedValueOnce({ ok: true, status: 200 });
    expect(await postSlack(SLACK, "x", f as unknown as typeof fetch)).toBe(true);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it("ne lève jamais d'exception", async () => {
    const f = vi.fn().mockRejectedValue(new Error("réseau"));
    expect(await postSlack(SLACK, "x", f as unknown as typeof fetch)).toBe(false);
    expect(await postSlack("https://evil.test", "x", f as unknown as typeof fetch)).toBe(false);
  });
});
