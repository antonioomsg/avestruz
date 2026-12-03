// Descarga saldos y movimientos de Enable Banking (Bankinter, Revolut) a las tablas banco_*.
// La llaman: la app (usuario de Antonio, al pulsar Actualizar) y pg_cron 4 veces al día (service role).
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SB_URL = Deno.env.get("SUPABASE_URL")!;
const SR = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const APP_ID = Deno.env.get("EB_APP_ID")!;
const OWNER = Deno.env.get("OWNER_UID")!;
const API = "https://api.enablebanking.com";
const sb = createClient(SB_URL, SR, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };

const b64u = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const enc = (o: unknown) => b64u(new TextEncoder().encode(JSON.stringify(o)));

let keyP: Promise<CryptoKey> | null = null;
function key() {
  if (!keyP) {
    const pem = Deno.env.get("EB_PRIVATE_KEY")!.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
    const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
    keyP = crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  }
  return keyP;
}
async function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const data = enc({ typ: "JWT", alg: "RS256", kid: APP_ID }) + "." + enc({ iss: "enablebanking.com", aud: "api.enablebanking.com", iat: now, exp: now + 3600 });
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", await key(), new TextEncoder().encode(data));
  return data + "." + b64u(sig);
}
async function eb(path: string, psu: Record<string, string>) {
  const r = await fetch(API + path, { headers: { Authorization: "Bearer " + await jwt(), ...psu } });
  if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
}
async function sha(s: string) {
  return b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s))).slice(0, 32);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  // Quién llama: service role (cron) o el usuario de Antonio.
  const tok = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  let presente = false;
  try {
    const role = JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role;
    if (role !== "service_role") {
      const { data } = await sb.auth.getUser(tok);
      if (data.user?.id !== OWNER) return new Response("no", { status: 403, headers: cors });
      presente = true;
    }
  } catch { return new Response("no", { status: 401, headers: cors }); }
  // Con Antonio delante se consulta al momento; sin él, el banco solo permite 4 al día.
  const psu: Record<string, string> = presente
    ? { "Psu-Ip-Address": (req.headers.get("x-forwarded-for") || "").split(",")[0].trim(), "Psu-User-Agent": req.headers.get("user-agent") || "Avestruz" }
    : {};
  const { data: ses } = await sb.from("banco_sesiones").select("*");
  const out: Record<string, unknown> = {};
  for (const s of ses || []) {
    try {
      const b = await eb(`/accounts/${s.account_uid}/balances`, psu);
      const bal = b.balances?.find((x: any) => ["ITAV", "CLAV", "ITBD", "CLBD", "XPCD"].includes(x.balance_type)) || b.balances?.[0];
      if (bal) await sb.from("banco_saldos").upsert({ cuenta: s.cuenta, banco: s.banco, saldo: +bal.balance_amount.amount, tipo: bal.balance_type, actualizado: new Date().toISOString(), valid_until: s.valid_until });
      const { data: ult } = await sb.from("banco_movimientos").select("fecha").eq("cuenta", s.cuenta).order("fecha", { ascending: false }).limit(1);
      const desde = new Date(ult?.[0]?.fecha ? Date.parse(ult[0].fecha) - 7 * 864e5 : Date.now() - 89 * 864e5).toISOString().slice(0, 10);
      let cont = "", n = 0;
      do {
        const t = await eb(`/accounts/${s.account_uid}/transactions?date_from=${desde}${cont ? "&continuation_key=" + encodeURIComponent(cont) : ""}`, psu);
        const filas = [];
        for (const x of t.transactions || []) {
          const imp = +x.transaction_amount.amount * (x.credit_debit_indicator === "DBIT" ? -1 : 1);
          const concepto = (x.remittance_information || []).join(" ").replace(/^\/TXT\/[DH]\|/, "").trim();
          const contra = (x.credit_debit_indicator === "DBIT" ? x.creditor?.name : x.debtor?.name) || null;
          const id = s.cuenta + ":" + (x.entry_reference || x.transaction_id || await sha([x.booking_date, x.value_date, imp, concepto].join("|")));
          filas.push({ id, cuenta: s.cuenta, fecha: x.booking_date || x.value_date, fecha_valor: x.value_date, importe: imp, concepto, contraparte: contra, estado: x.status, raw: x });
        }
        if (filas.length) await sb.from("banco_movimientos").upsert(filas);
        n += filas.length; cont = t.continuation_key || "";
      } while (cont);
      out[s.cuenta] = { saldo: bal?.balance_amount?.amount, movimientos: n };
    } catch (e) { out[s.cuenta] = { error: String(e).slice(0, 300) }; }
  }
  return new Response(JSON.stringify(out), { headers: { ...cors, "Content-Type": "application/json" } });
});
