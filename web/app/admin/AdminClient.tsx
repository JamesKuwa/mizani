"use client";

import { useCallback, useEffect, useState } from "react";
import { StaffGate, useStaffSession } from "@/lib/auth";
import { sb } from "@/lib/supabase";
import { kes, nairobi } from "@/lib/format";
import { todayEat } from "@/lib/scanner";

type Tab = "venues" | "residents" | "drops" | "addons" | "payouts";

export default function AdminClient() {
  const auth = useStaffSession("/admin/");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("venues");
  useEffect(() => {
    if (auth.stage === "ready") sb().rpc("am_i_admin_account").then(({ data }) => setIsAdmin(data === true));
  }, [auth.stage]);

  if (auth.stage !== "ready") return <StaffGate {...auth} title="Mizani admin" />;
  if (isAdmin === null) return <main><p className="muted">Loading…</p></main>;
  if (!isAdmin) return <main><h1>Not an admin account</h1><p><a href="#" onClick={(e) => { e.preventDefault(); sb().auth.signOut(); }}>Sign out</a></p></main>;

  return (
    <main style={{ maxWidth: 960 }}>
      <h1>Mizani admin</h1>
      <div className="row" style={{ gap: 8, margin: "12px 0", flexWrap: "wrap" }}>
        {(["venues", "residents", "drops", "addons", "payouts"] as Tab[]).map((t) => (
          <button key={t} style={{ width: "auto", background: tab === t ? "#0f5c4a" : "#8a9a93" }} onClick={() => setTab(t)}>
            {{ venues: "Venues", residents: "Resident checks", drops: "Weekend Drops", addons: "Audio packs", payouts: "Payouts" }[t]}
          </button>
        ))}
      </div>
      {tab === "venues" && <Venues />}
      {tab === "residents" && <Residents />}
      {tab === "drops" && <Drops />}
      {tab === "addons" && <Addons />}
      {tab === "payouts" && <Payouts />}
      <p className="muted"><a href="#" onClick={(e) => { e.preventDefault(); sb().auth.signOut(); }}>Sign out</a></p>
    </main>
  );
}

type V = { id: string; name: string; slug: string; region_slug: string; status: string; commission_bps: number };
const useVenues = () => {
  const [rows, setRows] = useState<V[]>([]);
  const load = useCallback(() => {
    sb().from("venues").select("id,name,slug,region_slug,status,commission_bps").order("name").then(({ data }) => setRows((data ?? []) as V[]));
  }, []);
  useEffect(() => { load(); }, [load]);
  return { rows, load };
};

// ───────── Venues: status, commission, staff ─────────
function Venues() {
  const { rows, load } = useVenues();
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<V | null>(null);
  const shown = rows.filter((v) => filter === "all" || v.status === filter);
  async function setStatus(v: V, status: string) {
    if (status === "live" && !confirm(`Publish ${v.name}? Only publish a venue that has signed, with filmed media, verified prices and capacity. Recheck KWS fees (LN 160/2025) if it charges park fees.`)) return;
    const { error } = await sb().from("venues").update({ status }).eq("id", v.id);
    if (error) alert(error.message);
    load();
  }
  async function setCommission(v: V) {
    const pct = prompt("Commission %", String(v.commission_bps / 100));
    if (pct == null || !/^\d+(\.\d{1,2})?$/.test(pct)) return;
    const { error } = await sb().from("venues").update({ commission_bps: Math.round(Number(pct) * 100) }).eq("id", v.id);
    if (error) alert(error.message);
    load();
  }
  return (
    <>
      <div className="card row">
        <span>{shown.length} venues</span>
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          {["all", "draft", "pending_review", "live", "suspended"].map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {shown.map((v) => (
        <div className="card" key={v.id}>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <div><strong>{v.name}</strong><div className="muted">{v.region_slug} · {v.status} · commission {v.commission_bps / 100}%</div></div>
            <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
              {v.status !== "live" && <button style={{ width: "auto" }} onClick={() => setStatus(v, "live")}>Publish</button>}
              {v.status === "live" && <button style={{ width: "auto", background: "#a12a1b" }} onClick={() => setStatus(v, "suspended")}>Suspend</button>}
              {v.status !== "draft" && <button style={{ width: "auto", background: "#8a9a93" }} onClick={() => setStatus(v, "draft")}>To draft</button>}
              <button style={{ width: "auto", background: "#8a9a93" }} onClick={setCommission.bind(null, v)}>Commission</button>
              <button style={{ width: "auto", background: "#8a9a93" }} onClick={() => setOpen(open?.id === v.id ? null : v)}>Staff</button>
            </div>
          </div>
          {open?.id === v.id && <Staff venue={v} />}
        </div>
      ))}
    </>
  );
}

function Staff({ venue }: { venue: V }) {
  const [rows, setRows] = useState<{ user_id: string; email: string; full_name: string | null; role: string }[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("venue_manager");
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    sb().rpc("admin_venue_staff", { p_venue: venue.id }).then(({ data }) => setRows((data ?? []) as typeof rows));
  }, [venue.id]);
  useEffect(() => { load(); }, [load]);
  async function add() {
    setErr(null);
    const { error } = await sb().rpc("admin_add_venue_staff", { p_venue: venue.id, p_email: email, p_role: role });
    if (error) return setErr(error.message.includes("no_account") ? "No account with that email. They sign up first (app or /merchant password link)." : error.message);
    setEmail(""); load();
  }
  async function remove(uid: string) {
    await sb().from("venue_staff").delete().eq("venue_id", venue.id).eq("user_id", uid);
    load();
  }
  return (
    <div style={{ marginTop: 8 }}>
      {rows.map((s) => (
        <div className="row" key={s.user_id} style={{ borderTop: "1px solid #eee", padding: "6px 0" }}>
          <span>{s.full_name ?? s.email} <span className="muted">· {s.email} · {s.role}</span></span>
          <a href="#" onClick={(e) => { e.preventDefault(); remove(s.user_id); }}>Remove</a>
        </div>
      ))}
      <input type="email" placeholder="Staff email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <select value={role} onChange={(e) => setRole(e.target.value)}><option value="venue_manager">Venue manager</option><option value="gate_scanner">Gate scanner</option></select>
      <button style={{ marginTop: 8 }} disabled={!email} onClick={add}>Add staff</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

// ───────── Resident verifications ─────────
type RV = { id: string; user_id: string; doc_type: string; storage_path: string | null; status: string; created_at: string };
function Residents() {
  const [rows, setRows] = useState<RV[]>([]);
  const [url, setUrl] = useState<Record<string, string>>({});
  const load = useCallback(() => {
    sb().from("resident_verifications").select("id,user_id,doc_type,storage_path,status,created_at").eq("status", "pending").order("created_at")
      .then(({ data }) => setRows((data ?? []) as RV[]));
  }, []);
  useEffect(() => { load(); }, [load]);
  async function view(r: RV) {
    if (!r.storage_path) return;
    const { data } = await sb().storage.from("resident-docs").createSignedUrl(r.storage_path, 120);
    if (data) setUrl({ ...url, [r.id]: data.signedUrl });
  }
  async function decide(r: RV, approve: boolean) {
    if (r.storage_path) await sb().storage.from("resident-docs").remove([r.storage_path]);
    const { error } = await sb().rpc("admin_review_resident", { p_id: r.id, p_approve: approve });
    if (error) alert(error.message);
    load();
  }
  return (
    <>
      {!rows.length && <p className="muted">No pending resident checks.</p>}
      {rows.map((r) => (
        <div className="card" key={r.id}>
          <div className="row"><span>{r.doc_type.replace("_", " ")} · submitted {nairobi(r.created_at)}</span>
            {r.storage_path && <a href="#" onClick={(e) => { e.preventDefault(); view(r); }}>View document (2 min link)</a>}</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url[r.id] && <img src={url[r.id]} alt="ID document" style={{ maxWidth: "100%", marginTop: 8 }} />}
          <div className="row" style={{ gap: 8, marginTop: 8 }}>
            <button onClick={() => decide(r, true)}>Verify resident</button>
            <button style={{ background: "#a12a1b" }} onClick={() => decide(r, false)}>Reject</button>
          </div>
          <p className="muted" style={{ marginBottom: 0 }}>The image is deleted as soon as you decide.</p>
        </div>
      ))}
    </>
  );
}

// ───────── Weekend Drops ─────────
type Drop = { id: string; title: string; release_at: string; ends_at: string; notified: boolean };
type PassOpt = { id: string; title: string; venues: { name: string } | null };

function nextThursdayNoonEat(): string {
  const today = todayEat();
  const d = new Date(`${today}T12:00:00+03:00`);
  const dow = new Date(`${today}T12:00:00+03:00`).getUTCDay(); // 0 Sun..6 Sat in UTC ≈ EAT at noon
  d.setUTCDate(d.getUTCDate() + ((4 - dow + 7) % 7 || 7));
  return d.toISOString();
}
const toLocalInput = (iso: string) => new Date(new Date(iso).getTime() + 3 * 3600_000).toISOString().slice(0, 16); // EAT wall time
const fromLocalInput = (v: string) => new Date(`${v}:00+03:00`).toISOString();

function Drops() {
  const [drops, setDrops] = useState<Drop[]>([]);
  const [passes, setPasses] = useState<PassOpt[]>([]);
  const [title, setTitle] = useState("Weekend Drop");
  const [release, setRelease] = useState(toLocalInput(nextThursdayNoonEat()));
  const [ends, setEnds] = useState(toLocalInput(new Date(new Date(nextThursdayNoonEat()).getTime() + 3 * 86400_000).toISOString()));
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    sb().from("flash_drops").select("id,title,release_at,ends_at,notified").order("release_at", { ascending: false }).limit(20).then(({ data }) => setDrops((data ?? []) as Drop[]));
    sb().from("passes").select("id,title,venues(name)").eq("active", true).then(({ data }) => setPasses((data ?? []) as unknown as PassOpt[]));
  }, []);
  useEffect(() => { load(); }, [load]);
  async function create() {
    setErr(null);
    const { error } = await sb().from("flash_drops").insert({ title, release_at: fromLocalInput(release), ends_at: fromLocalInput(ends) });
    if (error) return setErr(error.message);
    load();
  }
  return (
    <>
      <div className="card">
        <strong>New drop</strong> <span className="muted">(times in Nairobi)</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
        <label>Release <input type="datetime-local" value={release} onChange={(e) => setRelease(e.target.value)} /></label>
        <label>Ends <input type="datetime-local" value={ends} onChange={(e) => setEnds(e.target.value)} /></label>
        <button onClick={create}>Create drop</button>
        {err && <p className="err">{err}</p>}
      </div>
      {drops.map((d) => <DropCard key={d.id} drop={d} passes={passes} />)}
    </>
  );
}

function DropCard({ drop, passes }: { drop: Drop; passes: PassOpt[] }) {
  const [items, setItems] = useState<{ pass_id: string; visit_date: string; discount_bps: number; quantity: number; claimed: number }[]>([]);
  const [pass, setPass] = useState("");
  const [date, setDate] = useState(todayEat());
  const [pct, setPct] = useState("20");
  const [qty, setQty] = useState("5");
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    sb().from("flash_drop_items").select("pass_id,visit_date,discount_bps,quantity,claimed").eq("drop_id", drop.id).then(({ data }) => setItems((data ?? []) as typeof items));
  }, [drop.id]);
  useEffect(() => { load(); }, [load]);
  async function add() {
    setErr(null);
    const { error } = await sb().from("flash_drop_items").insert({ drop_id: drop.id, pass_id: pass, visit_date: date, discount_bps: Math.round(Number(pct) * 100), quantity: Number(qty) });
    if (error) return setErr(error.message.includes("discount_bps") ? "Discount must be 5% to 60%." : error.message);
    load();
  }
  const name = (id: string) => { const p = passes.find((x) => x.id === id); return p ? `${p.venues?.name}: ${p.title}` : id; };
  return (
    <div className="card">
      <strong>{drop.title}</strong>
      <div className="muted">{nairobi(drop.release_at)} to {nairobi(drop.ends_at)} · {drop.notified ? "push sent" : "push not sent yet"}</div>
      {items.map((i) => (
        <div key={i.pass_id + i.visit_date} className="row muted">
          <span>• {name(i.pass_id)} · {i.visit_date} · {i.discount_bps / 100}% off · {i.claimed}/{i.quantity} claimed</span>
          {i.claimed === 0 && <a href="#" onClick={async (e) => { e.preventDefault(); await sb().from("flash_drop_items").delete().eq("drop_id", drop.id).eq("pass_id", i.pass_id).eq("visit_date", i.visit_date); load(); }}>Remove</a>}
        </div>
      ))}
      <select value={pass} onChange={(e) => setPass(e.target.value)} style={{ marginTop: 8 }}>
        <option value="">Choose an active pass…</option>
        {passes.map((p) => <option key={p.id} value={p.id}>{p.venues?.name}: {p.title}</option>)}
      </select>
      <div className="row" style={{ gap: 8 }}>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <input placeholder="% off" value={pct} onChange={(e) => setPct(e.target.value)} />
        <input placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} />
      </div>
      <button disabled={!pass} onClick={add}>Add to drop</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

// ───────── Audio packs (addons kind audio_guide) ─────────
type Addon = { id: string; title: string; venue_id: string | null; region_slug: string | null; price_kes: number; r2_key: string | null; active: boolean };
function Addons() {
  const { rows: venues } = useVenues();
  const [rows, setRows] = useState<Addon[]>([]);
  const [f, setF] = useState({ title: "", venue_id: "", price: "0", r2_key: "" });
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    sb().from("addons").select("id,title,venue_id,region_slug,price_kes,r2_key,active").eq("kind", "audio_guide").order("title").then(({ data }) => setRows((data ?? []) as Addon[]));
  }, []);
  useEffect(() => { load(); }, [load]);
  async function add() {
    setErr(null);
    if (!/^\d+$/.test(f.price)) return setErr("Price in whole shillings.");
    if (!/^audio\/[\w.-]+\.zip$/.test(f.r2_key)) return setErr("R2 key like audio/hells-gate-v1.zip (upload the zip first).");
    const { error } = await sb().from("addons").insert({ kind: "audio_guide", title: f.title, venue_id: f.venue_id, price_kes: Number(f.price) * 100, r2_key: f.r2_key });
    if (error) return setErr(error.message);
    setF({ title: "", venue_id: "", price: "0", r2_key: "" }); load();
  }
  async function toggle(a: Addon) { await sb().from("addons").update({ active: !a.active }).eq("id", a.id); load(); }
  const vname = (id: string | null) => venues.find((v) => v.id === id)?.name ?? "Region-wide";
  return (
    <>
      <div className="card">
        <strong>Add an audio pack</strong>
        <p className="muted">Real recorded audio only. Zip format in docs/AUDIO_PACKS.md. Price 0 = bundled free with every booking at the venue. Paid packs are sold at web checkout, never in the app.</p>
        <input placeholder="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
        <select value={f.venue_id} onChange={(e) => setF({ ...f, venue_id: e.target.value })}>
          <option value="">Choose venue…</option>{venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        <input placeholder="Price KES (0 = bundled)" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} />
        <input placeholder="R2 key, e.g. audio/hells-gate-v1.zip" value={f.r2_key} onChange={(e) => setF({ ...f, r2_key: e.target.value })} />
        <button disabled={!f.title || !f.venue_id} onClick={add}>Add pack</button>
        {err && <p className="err">{err}</p>}
      </div>
      {rows.map((a) => (
        <div className="card row" key={a.id}>
          <div><strong>{a.title}</strong><div className="muted">{vname(a.venue_id)} · {a.price_kes ? kes(a.price_kes) : "Bundled"} · {a.r2_key}</div></div>
          <button style={{ width: "auto", background: a.active ? "#a12a1b" : "#0f5c4a" }} onClick={() => toggle(a)}>{a.active ? "Disable" : "Enable"}</button>
        </div>
      ))}
    </>
  );
}

// ───────── Payouts ─────────
type Payout = { id: string; venue_id: string; period_start: string; period_end: string; gross_kes: number; commission_kes: number; net_kes: number; status: string; reference: string | null };
function Payouts() {
  const { rows: venues } = useVenues();
  const [rows, setRows] = useState<Payout[]>([]);
  const [venue, setVenue] = useState("");
  const [start, setStart] = useState(todayEat().slice(0, 8) + "01");
  const [end, setEnd] = useState(todayEat());
  const [preview, setPreview] = useState<{ bookings: number; gross_kes: number; commission_kes: number; net_kes: number } | null>(null);
  const load = useCallback(() => {
    sb().from("payouts").select("*").order("created_at", { ascending: false }).limit(50).then(({ data }) => setRows((data ?? []) as Payout[]));
  }, []);
  useEffect(() => { load(); }, [load]);
  async function calc() {
    const { data } = await sb().rpc("admin_payout_preview", { p_venue: venue, p_start: start, p_end: end });
    setPreview(((data ?? []) as NonNullable<typeof preview>[])[0] ?? null);
  }
  async function create() {
    if (!preview) return;
    const { error } = await sb().from("payouts").insert({ venue_id: venue, period_start: start, period_end: end, gross_kes: preview.gross_kes, commission_kes: preview.commission_kes, net_kes: preview.net_kes });
    if (error) alert(error.message);
    setPreview(null); load();
  }
  async function markPaid(p: Payout) {
    const ref = prompt("M-Pesa or bank reference");
    if (!ref) return;
    await sb().from("payouts").update({ status: "paid", reference: ref }).eq("id", p.id);
    load();
  }
  const vname = (id: string) => venues.find((v) => v.id === id)?.name ?? id;
  return (
    <>
      <div className="card">
        <strong>New payout</strong> <span className="muted">(redeemed bookings by visit date)</span>
        <select value={venue} onChange={(e) => { setVenue(e.target.value); setPreview(null); }}>
          <option value="">Choose venue…</option>{venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
        <div className="row" style={{ gap: 8 }}>
          <input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <button disabled={!venue} onClick={calc}>Calculate</button>
        {preview && (
          <div style={{ marginTop: 8 }}>
            <p>{preview.bookings} bookings · gross {kes(preview.gross_kes)} · commission {kes(preview.commission_kes)} · <strong>net {kes(preview.net_kes)}</strong></p>
            <button disabled={!preview.bookings} onClick={create}>Create payout</button>
          </div>
        )}
      </div>
      {rows.map((p) => (
        <div className="card row" key={p.id}>
          <div><strong>{vname(p.venue_id)}</strong><div className="muted">{p.period_start} to {p.period_end} · net {kes(p.net_kes)} · {p.status}{p.reference ? ` · ${p.reference}` : ""}</div></div>
          {p.status !== "paid" && <button style={{ width: "auto" }} onClick={() => markPaid(p)}>Mark paid</button>}
        </div>
      ))}
    </>
  );
}
