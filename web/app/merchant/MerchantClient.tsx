"use client";

import { useCallback, useEffect, useState } from "react";
import { StaffGate, useStaffSession } from "@/lib/auth";
import { sb } from "@/lib/supabase";
import { kes, nairobi } from "@/lib/format";
import { todayEat } from "@/lib/scanner";

type StaffVenue = { venue_id: string; role: string; name: string; status: string };
type Tab = "inventory" | "bookings" | "drops" | "scanners" | "details";

export default function MerchantClient() {
  const auth = useStaffSession("/merchant/");
  const [venues, setVenues] = useState<StaffVenue[] | null>(null);
  const [venue, setVenue] = useState<StaffVenue | null>(null);
  const [tab, setTab] = useState<Tab>("inventory");

  useEffect(() => {
    if (auth.stage !== "ready") return;
    sb().rpc("my_staff_venues").then(({ data }) => {
      const list = (data ?? []) as StaffVenue[];
      setVenues(list);
      if (list.length === 1) setVenue(list[0]);
    });
  }, [auth.stage]);

  if (auth.stage !== "ready") return <StaffGate {...auth} title="Mizani merchant portal" />;
  if (!venues) return <main><p className="muted">Loading your venues…</p></main>;
  if (!venues.length) return <main><h1>No venue yet</h1><p className="muted">Your account isn&apos;t linked to a venue. Ask Mizani to add you.</p><SignOut /></main>;
  if (!venue) return (
    <main>
      <h1>Choose a venue</h1>
      {venues.map((v) => <div className="card" key={v.venue_id}><button onClick={() => setVenue(v)}>{v.name}</button></div>)}
      <SignOut />
    </main>
  );

  const manager = venue.role === "venue_manager";
  return (
    <main style={{ maxWidth: 860 }}>
      <div className="row">
        <div>
          <p className="muted" style={{ margin: 0 }}>Merchant portal</p>
          <h1>{venue.name}</h1>
        </div>
        <span className="pill">{venue.status === "live" ? "Live" : "Draft: hidden until signed"}</span>
      </div>
      <div className="row" style={{ gap: 8, margin: "12px 0", flexWrap: "wrap" }}>
        {(["inventory", "bookings", ...(manager ? ["drops", "scanners", "details"] : [])] as Tab[]).map((t) => (
          <button key={t} style={{ width: "auto", background: tab === t ? "#0f5c4a" : "#8a9a93" }} onClick={() => setTab(t)}>
            {{ inventory: "Passes & dates", bookings: "Bookings", drops: "Weekend Drops", scanners: "Gate scanners", details: "Venue details" }[t]}
          </button>
        ))}
      </div>
      {tab === "inventory" && <Inventory venueId={venue.venue_id} canEdit={manager} />}
      {tab === "bookings" && <Bookings venueId={venue.venue_id} />}
      {tab === "drops" && <DropOffers venueId={venue.venue_id} />}
      {tab === "scanners" && <Scanners venueId={venue.venue_id} />}
      {tab === "details" && <Details venueId={venue.venue_id} />}
      {venues.length > 1 && <p><a href="#" onClick={(e) => { e.preventDefault(); setVenue(null); }}>Switch venue</a></p>}
      <SignOut />
    </main>
  );
}

function SignOut() {
  return <p className="muted"><a href="#" onClick={(e) => { e.preventDefault(); sb().auth.signOut(); }}>Sign out</a></p>;
}

function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00+03:00`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

// ───────── Passes & per-date inventory ─────────
type Pass = { id: string; title: string; kind: string; price_resident_kes: number; price_nonres_usd: number | null; active: boolean; min_guests: number; max_guests: number };
type Inv = { pass_id: string; visit_date: string; capacity: number; held: number; sold: number };

function Inventory({ venueId, canEdit }: { venueId: string; canEdit: boolean }) {
  const [passes, setPasses] = useState<Pass[]>([]);
  const [inv, setInv] = useState<Inv[]>([]);
  const [from, setFrom] = useState(todayEat());
  const [days, setDays] = useState(14);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: p } = await sb().from("passes").select("id,title,kind,price_resident_kes,price_nonres_usd,active,min_guests,max_guests").eq("venue_id", venueId).order("title");
    const list = (p ?? []) as Pass[];
    setPasses(list);
    if (!list.length) return setInv([]);
    const { data: i } = await sb().from("pass_inventory").select("pass_id,visit_date,capacity,held,sold")
      .in("pass_id", list.map((x) => x.id)).gte("visit_date", from).lte("visit_date", addDays(from, days - 1));
    setInv((i ?? []) as Inv[]);
  }, [venueId, from, days]);
  useEffect(() => { load(); }, [load]);

  async function setCapacity(passId: string, date: string, cap: number) {
    setMsg(null);
    const existing = inv.find((x) => x.pass_id === passId && x.visit_date === date);
    const { error } = existing
      ? await sb().from("pass_inventory").update({ capacity: cap }).eq("pass_id", passId).eq("visit_date", date)
      : await sb().from("pass_inventory").insert({ pass_id: passId, visit_date: date, capacity: cap });
    if (error) setMsg(error.message.includes("check") ? "Capacity can't go below what's already held or sold." : error.message);
    load();
  }

  async function bulk(passId: string, cap: number) {
    for (let n = 0; n < days; n++) await setCapacity(passId, addDays(from, n), cap);
  }

  async function savePass(p: Pass, patch: Partial<Pass>) {
    const { error } = await sb().from("passes").update(patch).eq("id", p.id);
    setMsg(error ? error.message : "Saved.");
    load();
  }

  const dates = Array.from({ length: days }, (_, n) => addDays(from, n));
  return (
    <>
      <div className="card row" style={{ flexWrap: "wrap" }}>
        <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: "auto" }} /></label>
        <label>Days <select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 14, 30].map((d) => <option key={d}>{d}</option>)}</select></label>
      </div>
      {msg && <p className="muted">{msg}</p>}
      {!passes.length && <p className="muted">No passes yet. Mizani sets up passes from your published rate card when you sign.</p>}
      {passes.map((p) => (
        <div className="card" key={p.id}>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <div>
              <strong>{p.title}</strong> <span className="muted">· {p.kind.replace("_", " ")} · {p.min_guests} to {p.max_guests} guests</span>
              <div className="muted">Resident {kes(p.price_resident_kes)}{p.price_nonres_usd != null ? ` · Non-resident USD ${(p.price_nonres_usd / 100).toFixed(2)}` : " · Residents only"}</div>
            </div>
            {canEdit && (
              <div className="row" style={{ gap: 8 }}>
                <button style={{ width: "auto" }} onClick={() => {
                  const v = prompt("Resident price in KES (whole shillings)", String(p.price_resident_kes / 100));
                  if (v && /^\d+$/.test(v)) savePass(p, { price_resident_kes: Number(v) * 100 });
                }}>Edit price</button>
                <button style={{ width: "auto", background: p.active ? "#a12a1b" : "#0f5c4a" }} onClick={() => savePass(p, { active: !p.active })}>{p.active ? "Pause" : "Activate"}</button>
              </div>
            )}
          </div>
          {canEdit && (
            <p><a href="#" onClick={(e) => { e.preventDefault(); const v = prompt(`Capacity for all ${days} days`); if (v && /^\d+$/.test(v)) bulk(p.id, Number(v)); }}>Set capacity for all shown days</a></p>
          )}
          <div style={{ overflowX: "auto" }}>
            <table style={{ borderCollapse: "collapse", fontSize: ".85rem" }}>
              <thead><tr><th style={{ textAlign: "left", padding: 4 }}>Date</th>{dates.map((d) => <th key={d} style={{ padding: 4 }}>{d.slice(5)}</th>)}</tr></thead>
              <tbody>
                <tr><td style={{ padding: 4 }}>Capacity</td>{dates.map((d) => {
                  const i = inv.find((x) => x.pass_id === p.id && x.visit_date === d);
                  return (
                    <td key={d} style={{ padding: 2 }}>
                      <input style={{ width: 52, padding: 4, margin: 0 }} defaultValue={i?.capacity ?? ""} disabled={!canEdit} key={`${d}-${i?.capacity}`}
                        onBlur={(e) => { const v = e.target.value; if (/^\d+$/.test(v) && Number(v) !== (i?.capacity ?? -1)) setCapacity(p.id, d, Number(v)); }} />
                    </td>
                  );
                })}</tr>
                <tr><td style={{ padding: 4 }}>Sold</td>{dates.map((d) => { const i = inv.find((x) => x.pass_id === p.id && x.visit_date === d); return <td key={d} style={{ padding: 4, textAlign: "center" }}>{i ? i.sold : "–"}</td>; })}</tr>
                <tr><td style={{ padding: 4 }}>On hold</td>{dates.map((d) => { const i = inv.find((x) => x.pass_id === p.id && x.visit_date === d); return <td key={d} style={{ padding: 4, textAlign: "center" }}>{i ? i.held : "–"}</td>; })}</tr>
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </>
  );
}

// ───────── Bookings ─────────
type Bk = { id: string; short_code: string; visit_date: string; guests: number; status: string; tier: string; total_kes: number; holder_name: string | null; passes: { title: string } | null };

function Bookings({ venueId }: { venueId: string }) {
  const [rows, setRows] = useState<Bk[]>([]);
  const [from, setFrom] = useState(todayEat());
  useEffect(() => {
    sb().from("bookings").select("id,short_code,visit_date,guests,status,tier,total_kes,holder_name,passes(title)")
      .eq("venue_id", venueId).gte("visit_date", from).lte("visit_date", addDays(from, 30))
      .in("status", ["confirmed", "redeemed", "collecting", "held"]).order("visit_date")
      .then(({ data }) => setRows((data ?? []) as unknown as Bk[]));
  }, [venueId, from]);
  return (
    <div className="card" style={{ overflowX: "auto" }}>
      <label>From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} style={{ width: "auto" }} /></label>
      {!rows.length ? <p className="muted">No bookings in the next 30 days.</p> : (
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: ".9rem" }}>
          <thead><tr>{["Date", "Code", "Guest", "Pass", "Guests", "Tier", "Total", "Status"].map((h) => <th key={h} style={{ textAlign: "left", padding: 6 }}>{h}</th>)}</tr></thead>
          <tbody>{rows.map((b) => (
            <tr key={b.id} style={{ borderTop: "1px solid #eee" }}>
              <td style={{ padding: 6 }}>{nairobi(b.visit_date, false)}</td><td>{b.short_code}</td><td>{b.holder_name ?? "Guest"}</td>
              <td>{b.passes?.title}</td><td>{b.guests}</td><td>{b.tier === "resident" ? "Resident" : "Non-resident"}</td>
              <td>{kes(b.total_kes)}</td><td>{b.status}</td>
            </tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}

// ───────── Gate scanner devices ─────────
type Dev = { id: string; label: string; active: boolean; created_at: string };

function Scanners({ venueId }: { venueId: string }) {
  const [rows, setRows] = useState<Dev[]>([]);
  const [label, setLabel] = useState("");
  const [created, setCreated] = useState<{ id: string; pin: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(() => {
    sb().from("scanner_devices").select("id,label,active,created_at").eq("venue_id", venueId).order("created_at")
      .then(({ data }) => setRows((data ?? []) as Dev[]));
  }, [venueId]);
  useEffect(() => { load(); }, [load]);

  async function register() {
    setErr(null);
    const pin = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    const { data, error } = await sb().rpc("register_scanner_device", { p_venue: venueId, p_label: label, p_device_hash: crypto.randomUUID(), p_pin: pin });
    if (error) return setErr(error.message);
    setCreated({ id: data as string, pin });
    setLabel("");
    load();
  }
  async function toggle(d: Dev) {
    await sb().from("scanner_devices").update({ active: !d.active }).eq("id", d.id);
    load();
  }
  return (
    <>
      <div className="card">
        <strong>Add a gate device</strong>
        <p className="muted">Open {typeof window !== "undefined" ? window.location.origin : ""}/scan/ on the gate phone and enter the ID and PIN shown once here.</p>
        <input placeholder="Label, e.g. Main gate phone" value={label} onChange={(e) => setLabel(e.target.value)} />
        <button onClick={register} disabled={!label.trim()}>Create device</button>
        {err && <p className="err">{err}</p>}
        {created && (
          <div className="card" style={{ background: "#e8f1ee" }}>
            <div>Device ID: <code style={{ wordBreak: "break-all" }}>{created.id}</code></div>
            <div>PIN: <code style={{ fontSize: "1.3rem" }}>{created.pin}</code></div>
            <p className="muted" style={{ marginBottom: 0 }}>Write the PIN down now. It is stored hashed and can&apos;t be shown again.</p>
          </div>
        )}
      </div>
      {rows.map((d) => (
        <div className="card row" key={d.id}>
          <div><strong>{d.label}</strong><div className="muted">Added {nairobi(d.created_at)} · {d.active ? "Active" : "Disabled"}</div></div>
          <button style={{ width: "auto", background: d.active ? "#a12a1b" : "#0f5c4a" }} onClick={() => toggle(d)}>{d.active ? "Disable" : "Enable"}</button>
        </div>
      ))}
    </>
  );
}

// ───────── Venue details (what the Trip Wallet shows offline) ─────────
const FIELDS = [
  ["description", "Description"],
  ["address", "Address"],
  ["gate_phone", "Gate phone"],
  ["emergency_phone", "Emergency phone"],
  ["road_notes", "Last-mile road notes"],
  ["parking_notes", "Parking"],
  ["best_season", "Best season"],
] as const;

function Details({ venueId }: { venueId: string }) {
  const [v, setV] = useState<Record<string, string | null> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    sb().from("venues").select(FIELDS.map((f) => f[0]).join(",")).eq("id", venueId).single()
      .then(({ data }) => setV((data ?? {}) as unknown as Record<string, string | null>));
  }, [venueId]);
  if (!v) return <p className="muted">Loading…</p>;
  async function save() {
    const { error } = await sb().from("venues").update(v!).eq("id", venueId);
    setMsg(error ? error.message : "Saved. Travellers see this in their offline Trip Wallet after their next sync.");
  }
  return (
    <div className="card">
      {FIELDS.map(([k, label]) => (
        <label key={k} style={{ display: "block" }}>{label}
          {k === "description" || k === "road_notes"
            ? <textarea style={{ width: "100%", minHeight: 80, padding: 10, borderRadius: 10, border: "1px solid #d6cfc2" }} value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
            : <input value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} />}
        </label>
      ))}
      <button onClick={save}>Save details</button>
      {msg && <p className="muted">{msg}</p>}
    </div>
  );
}

// ───────── Offer passes to Thursday Weekend Drops ─────────
function DropOffers({ venueId }: { venueId: string }) {
  const [drops, setDrops] = useState<{ id: string; title: string; release_at: string; ends_at: string }[]>([]);
  const [passes, setPasses] = useState<{ id: string; title: string }[]>([]);
  const [items, setItems] = useState<{ drop_id: string; pass_id: string; visit_date: string; discount_bps: number; quantity: number; claimed: number }[]>([]);
  const [f, setF] = useState({ drop: "", pass: "", date: todayEat(), pct: "20", qty: "5" });
  const [err, setErr] = useState<string | null>(null);
  const load = useCallback(async () => {
    const [{ data: d }, { data: p }] = await Promise.all([
      sb().from("flash_drops").select("id,title,release_at,ends_at").gt("ends_at", new Date().toISOString()).order("release_at"),
      sb().from("passes").select("id,title").eq("venue_id", venueId).eq("active", true),
    ]);
    setDrops((d ?? []) as typeof drops);
    const ps = (p ?? []) as typeof passes;
    setPasses(ps);
    if (ps.length) {
      const { data: i } = await sb().from("flash_drop_items").select("drop_id,pass_id,visit_date,discount_bps,quantity,claimed").in("pass_id", ps.map((x) => x.id));
      setItems((i ?? []) as typeof items);
    }
  }, [venueId]);
  useEffect(() => { load(); }, [load]);
  async function offer() {
    setErr(null);
    const pct = Number(f.pct), qty = Number(f.qty);
    if (!(pct >= 5 && pct <= 60)) return setErr("Discount must be 5% to 60%.");
    if (!(qty > 0)) return setErr("Quantity must be at least 1.");
    const { error } = await sb().from("flash_drop_items").insert({ drop_id: f.drop, pass_id: f.pass, visit_date: f.date, discount_bps: Math.round(pct * 100), quantity: qty });
    if (error) return setErr(error.message);
    load();
  }
  const title = (id: string) => passes.find((p) => p.id === id)?.title ?? id;
  return (
    <>
      <div className="card">
        <strong>Offer a pass to a Weekend Drop</strong>
        <p className="muted">Drops release on Thursdays and push to every Mizani user. Offer spare capacity at 5% to 60% off; Mizani reviews before release.</p>
        {!drops.length ? <p className="muted">No upcoming drops yet.</p> : (
          <>
            <select value={f.drop} onChange={(e) => setF({ ...f, drop: e.target.value })}>
              <option value="">Choose a drop…</option>
              {drops.map((d) => <option key={d.id} value={d.id}>{d.title} · {nairobi(d.release_at)}</option>)}
            </select>
            <select value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} style={{ marginTop: 8 }}>
              <option value="">Choose a pass…</option>
              {passes.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
            <div className="row" style={{ gap: 8 }}>
              <input type="date" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
              <input placeholder="% off" value={f.pct} onChange={(e) => setF({ ...f, pct: e.target.value })} />
              <input placeholder="Qty" value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} />
            </div>
            <button disabled={!f.drop || !f.pass} onClick={offer}>Offer</button>
          </>
        )}
        {err && <p className="err">{err}</p>}
      </div>
      {items.map((i) => (
        <div className="card" key={i.drop_id + i.pass_id + i.visit_date}>
          {title(i.pass_id)} · {i.visit_date} · {i.discount_bps / 100}% off · {i.claimed}/{i.quantity} claimed
        </div>
      ))}
    </>
  );
}
