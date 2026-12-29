// Sankalp – push notifications for the sadhana tracker.
// Actions (POST JSON {action, ...}):
//   vapid  → { publicKey }
//   test   → test push to the signed-in member   (Authorization: Bearer <session>)
//   cheer  → tell the rest of the family         {title, body} (Authorization: Bearer <session>)
//   tick   → reminder sweep (pg_cron every 5 minutes, needs x-cron-key header)
//
// A reminder counts as given only when a phone's push service accepted it. Otherwise it is tried again on
// each sweep for an hour. Every result is kept in sk_reminder_log, whose unique key also stops a second copy.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";
import { isDue, mayRetry, outcome } from "./delivery.mjs";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function secret(key: string) {
  const { data } = await db.from("sk_secrets").select("value").eq("key", key).maybeSingle();
  return data?.value as string | undefined;
}

async function vapid() {
  let pub = await secret("vapid_public");
  let priv = await secret("vapid_private");
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await db.from("sk_secrets").upsert([
      { key: "vapid_public", value: k.publicKey },
      { key: "vapid_private", value: k.privateKey },
    ]);
    pub = k.publicKey; priv = k.privateKey;
  }
  webpush.setVapidDetails("mailto:sankalp@example.com", pub, priv);
  return pub;
}

// Declarative Web Push (iOS 18.4+): iOS shows the notification and opens `navigate` itself, without
// waking the service worker, which on iPhone can lose track of which Home Screen app was tapped.
// Other browsers ignore these two keys and sw.js reads the plain fields as before.
const APP_URL = "https://sankalp.balendu.me/";
function wire(p: Record<string, unknown>) {
  return JSON.stringify({
    ...p,
    web_push: 8030,
    notification: {
      title: String(p.title || "Sankalp"), body: String(p.body ?? ""), tag: String(p.tag ?? "sankalp"),
      silent: !!p.silent, navigate: new URL(String(p.url ?? "./"), APP_URL).href,
    },
  });
}

type Result = { phones: number; gone: number; reached: number; error: string | null };
async function pushTo(memberIds: string[], payload: Record<string, unknown>): Promise<Result> {
  const out: Result = { phones: 0, gone: 0, reached: 0, error: null };
  if (!memberIds.length) return out;
  await vapid();
  const { data: subs, error } = await db.from("sk_push_subs").select("*").in("member_id", memberIds);
  if (error) throw new Error("could not read phones: " + error.message);
  out.phones = subs.length;
  for (const s of subs) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        wire(payload),
        { TTL: 60 * 60 * 6, urgency: "high", timeout: 10000 },
      );
      out.reached++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) {
        await db.from("sk_push_subs").delete().eq("endpoint", s.endpoint);   // the app registers the phone again when opened
        out.gone++; out.error ??= "registration expired";
      } else {
        out.error = `push service ${code ?? "unreachable"}`;
        console.error("push failed", code, String(e));
      }
    }
  }
  return out;
}

// Resolve the signed-in user's member row from their Supabase session token.
async function caller(req: Request) {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await db.auth.getUser(token);
  if (!data?.user) return null;
  const { data: m } = await db.from("sk_members").select("id,family_code,name").eq("user_id", data.user.id).limit(1).maybeSingle();
  return m;
}

// ---- date helpers (local to the member's time zone) ----
function localNow(tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(new Date()).map((x) => [x.type, x.value]),
  );
  return { date: `${p.year}-${p.month}-${p.day}`, minutes: +p.hour * 60 + +p.minute };
}
const jaiOf = (kind: string) => ({ saptashloki: "Jai Mata Di!", ganesha: "Jai Ganesha!", vagdevi: "Jai Sharade!", vishnu: "Om Namo Narayanaya!", custom: "🙏" } as Record<string, string>)[kind] || "Jai Shri Ram!";
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
const plusDays = (a: string, n: number) => new Date(Date.parse(a + "T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const dowOf = (d: string) => new Date(d + "T00:00:00Z").getUTCDay();
// Weekly sankalps (weekdays set) are kept only on those weekdays; total_days counts sittings.
function spanOf(s: { start_date: string; total_days: number; weekdays?: number[] | null }, excused: string[]) {
  const need = s.total_days + excused.length, w = s.weekdays?.length ? s.weekdays : null;
  if (!w) return need;
  let n = 0, i = 0;
  for (; n < need && i < 8000; i++) if (w.includes(dowOf(plusDays(s.start_date, i)))) n++;
  return i;
}

// deno-lint-ignore no-explicit-any
type Row = Record<string, any> & { start_date: string; total_days: number };

// Take this reminder so that no other sweep sends it too. null: it was sent, or another sweep has it.
async function claim(s: Row, kind: string, date: string, time: string): Promise<{ id: string | null } | null> {
  const key = { sadhana_id: s.id, kind, local_date: date, due_time: time };
  const { data, error } = await db.from("sk_reminder_log").insert({ ...key, member_id: s.member_id }).select("id").maybeSingle();
  if (data) return data;
  // The log itself is unavailable: a reminder matters more than its record, and last_*_on still stops a repeat.
  if (error?.code !== "23505") { console.error("reminder log unavailable", error); return { id: null }; }
  const { data: old } = await db.from("sk_reminder_log").select("id,status,attempts,updated_at").match(key).maybeSingle();
  if (!old || !mayRetry(old, Date.now())) return null;
  const { data: got } = await db.from("sk_reminder_log")
    .update({ status: "sending", attempts: old.attempts + 1, updated_at: new Date().toISOString() })
    .eq("id", old.id).eq("attempts", old.attempts).select("id").maybeSingle();   // only one sweep can win this
  return got;
}

async function deliver(s: Row, kind: "reminder" | "nudge", date: string, payload: Record<string, unknown>) {
  const mine = await claim(s, kind, date, kind === "reminder" ? s.reminder_time : s.nudge_time);
  if (!mine) return "already";
  let res: Result, status: string;
  try { res = await pushTo([s.member_id], payload); status = outcome(res); }
  catch (e) { res = { phones: 0, gone: 0, reached: 0, error: String(e).slice(0, 160) }; status = "refused"; }
  if (mine.id) {
    await db.from("sk_reminder_log").update({ status, phones: res.phones, reached: res.reached, error: res.error, updated_at: new Date().toISOString() }).eq("id", mine.id);
  }
  if (status === "sent") {
    await db.from("sk_sadhanas").update(kind === "reminder" ? { last_reminded_on: date } : { last_nudged_on: date }).eq("id", s.id);
  }
  return status;
}

async function tick() {
  const { data: rows, error } = await db
    .from("sk_sadhanas")
    .select("*, sk_members!inner(id,name,tz)")
    .eq("status", "active")
    .or("reminder_time.not.is.null,nudge_time.not.is.null");
  if (error) throw new Error("could not read sankalps: " + error.message);
  const results: Record<string, number> = {};
  for (const s of rows) {
    // one sankalp that cannot be worked out must not cost everyone after it their reminder
    let r: string | null;
    try { r = await remind(s); } catch (e) { console.error("reminder", s.id, String(e)); r = "error"; }
    if (r) results[r] = (results[r] ?? 0) + 1;
  }
  return { sent: results.sent ?? 0, results };
}

async function remind(s: Row): Promise<string | null> {
  const tz = s.sk_members.tz || "Asia/Kolkata";
  const now = localNow(tz);
  const excused: string[] = s.excused_dates ?? [];
  const w: number[] | null = s.weekdays?.length ? s.weekdays : null;
  const off = (d: string) => !!w && !w.includes(dowOf(d));
  const span = dayDiff(s.start_date, now.date);
  if (span < 0 || span >= spanOf(s, excused)) return null;
  if (excused.includes(now.date) || off(now.date)) return null;
  let on = span + 1;
  if (w) { on = 0; for (let i = 0; i <= span; i++) if (!off(plusDays(s.start_date, i))) on++; }
  const day = on - excused.filter((d) => d < now.date).length;

  const { data: logs, error } = await db.from("sk_logs").select("log_date,count").eq("sadhana_id", s.id).gte("log_date", s.start_date).lte("log_date", now.date);
  if (error) throw new Error(error.message);   // without the days, a kept sankalp would look broken
  const byDate = new Map(logs.map((l) => [l.log_date, l.count]));
  const done = byDate.get(now.date) ?? 0;
  if (done >= s.daily_target) return null;

  // strict sankalp: was any earlier day missed? (the app restarts it on next open)
  let broken = false;
  if (s.strict !== false) {
    const hist: { until: string; target: number }[] = s.target_history ?? [];
    for (let i = 0; i < span; i++) {
      const d = plusDays(s.start_date, i);
      if (excused.includes(d) || off(d)) continue;
      let target = s.daily_target;
      for (let k = hist.length - 1; k >= 0; k--) { if (d < hist[k].until) target = hist[k].target; else break; }
      if ((byDate.get(d) ?? 0) < target) { broken = true; break; }
    }
  }

  const progress = s.daily_target > 1 ? ` · ${done}/${s.daily_target} ${s.unit}` : "";
  if (isDue(s.reminder_time, s.last_reminded_on, now)) {
    const status = await deliver(s, "reminder", now.date, {
      title: broken ? `🔁 ${s.title} — Day 1 again` : `🙏 ${s.title}`,
      body: broken ? `A day was missed, so the sankalp begins again today. ${jaiOf(s.kind)}` : `Day ${day} of ${s.total_days}${progress}. ${jaiOf(s.kind)}`,
      tag: `remind-${s.id}`, url: "./",
    });
    if (status !== "already") return status;
  }
  if (isDue(s.nudge_time, s.last_nudged_on, now)) {
    return await deliver(s, "nudge", now.date, {
      title: `⏳ ${s.title} still pending`,
      body: broken ? `Begin again today — open Sankalp to start Day 1.` : s.strict !== false
        ? `Day ${day} isn't complete yet${progress}. Missing today restarts the sankalp from Day 1.`
        : `Day ${day} isn't complete yet${progress}. A few minutes keeps the sankalp unbroken.`,
      tag: `remind-${s.id}`, url: "./",
    });
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json().catch(() => ({}));
    switch (body.action) {
      case "vapid":
        return json({ publicKey: await vapid() });
      case "test": {
        const me = await caller(req);
        if (!me) return json({ error: "sign in first" }, 401);
        const n = await pushTo([me.id], { title: "🔔 Notifications are on", body: "Jai Hanuman! Reminders will arrive here.", tag: "test", url: "./" });
        return json({ sent: n.reached, devices: n.phones });
      }
      case "cheer": {
        const me = await caller(req);
        if (!me) return json({ error: "sign in first" }, 401);
        const { data: others } = await db.from("sk_members").select("id").eq("family_code", me.family_code).neq("id", me.id);
        const n = await pushTo((others ?? []).map((o) => o.id), {
          title: String(body.title ?? "").slice(0, 80), body: String(body.body ?? "").slice(0, 160), tag: "cheer", url: "./",
        });
        return json({ sent: n.reached });
      }
      case "tick": {
        if (req.headers.get("x-cron-key") !== (await secret("cron_key"))) return json({ error: "forbidden" }, 403);
        return json(await tick());
      }
      default:
        return json({ error: "unknown action" }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});
