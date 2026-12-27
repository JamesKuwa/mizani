"use client";
// Web checkout: pass, date, guests, paid add-ons (e.g. audio packs), M-Pesa STK.
// Add-ons are sold here, never as an in-app digital purchase. Bundled (free) packs
// arrive in the Trip Wallet automatically.
import { useEffect, useMemo, useState } from "react";
import { SignInCard, useSession } from "@/lib/traveller";
import { anonKey, functionsUrl, sb } from "@/lib/supabase";
import { kes, nairobi, normalizeKePhone } from "@/lib/format";
import { todayEat } from "@/lib/scanner";

type Pass = { id: string; title: string; kind: string; description: string | null; min_guests: number; max_guests: number; price_resident_kes: number; price_nonres_usd: number | null; group_eligible: boolean; active: boolean; inclusions: string[] };
type Venue = { id: string; name: string; slug: string; region_slug: string; description: string | null; status: string; passes: Pass[] };
type Addon = { id: string; title: string; kind: string; price_kes: number };
type Booking = { id: string; short_code: string; total_kes: number; fees_kes: number; paid_kes: number; hold_expires_at: string; status: string };

function slugFromPath(): string | null {
  const m = window.location.pathname.match(/\/book\/([^/]+)/);
  return m ? decodeURIComponent(m[1]) : new URLSearchParams(window.location.search).get("v");
}

export default function BookClient() {
  const session = useSession();
  const [slug, setSlug] = useState<string | null>(null);
  const [venue, setVenue] = useState<Venue | null | undefined>(undefined);
  const [addons, setAddons] = useState<Addon[]>([]);

  useEffect(() => {
    const s = slugFromPath();
    setSlug(s);
    if (!s) return setVenue(null);
    sb().from("venues").select("id,name,slug,region_slug,description,status,passes(id,title,kind,description,min_guests,max_guests,price_resident_kes,price_nonres_usd,group_eligible,active,inclusions)")
      .eq("slug", s).maybeSingle().then(async ({ data }) => {
        const v = data as Venue | null;
        setVenue(v);
        if (!v) return;
        const { data: a } = await sb().from("addons").select("id,title,kind,price_kes,venue_id,region_slug")
          .eq("active", true).gt("price_kes", 0).or(`venue_id.eq.${v.id},and(venue_id.is.null,region_slug.eq.${v.region_slug})`);
        setAddons((a ?? []) as Addon[]);
      });
  }, []);

  if (venue === undefined || session === undefined) return <main><p className="muted">Loading…</p></main>;
  if (!venue) return <main><h1>Venue not found</h1><p className="muted">It may not be live yet.</p></main>;
  if (!session) return <SignInCard path={`/book/${slug}/`} title={`Book ${venue.name}`} blurb="Sign in with the same account you use in the Mizani app, so your pass lands in your Trip Wallet." />;
  return <Checkout venue={venue} addons={addons} />;
}

function Checkout({ venue, addons }: { venue: Venue; addons: Addon[] }) {
  const passes = venue.passes.filter((p) => p.active);
  const [passId, setPassId] = useState(passes[0]?.id ?? "");
  const pass = passes.find((p) => p.id === passId);
  const [date, setDate] = useState(todayEat());
  const [guests, setGuests] = useState(pass?.min_guests ?? 1);
  const [tier, setTier] = useState<"resident" | "non_resident">("resident");
  const [picked, setPicked] = useState<string[]>([]);
  const [booking, setBooking] = useState<Booking | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (pass) setGuests((g) => Math.min(Math.max(g, pass.min_guests), pass.max_guests)); }, [pass]);
  const addonTotal = useMemo(() => addons.filter((a) => picked.includes(a.id)).reduce((s, a) => s + a.price_kes, 0), [addons, picked]);

  async function reserve() {
    if (!pass) return;
    setErr(null); setBusy(true);
    const { data, error } = await sb().rpc("create_booking", {
      p_pass: pass.id, p_visit_date: date, p_guests: guests, p_quantity: 1, p_tier: tier, p_mode: "solo", p_addons: picked,
    });
    setBusy(false);
    if (error) return setErr(bookingError(error.message));
    setBooking(data as Booking);
  }

  if (!passes.length) return <main><h1>{venue.name}</h1><p className="muted">No passes on sale right now.</p></main>;
  if (booking) return <Pay booking={booking} venue={venue} />;

  return (
    <main>
      <p className="muted">Book</p>
      <h1>{venue.name}</h1>
      {venue.description && <p className="muted">{venue.description}</p>}
      <div className="card">
        <strong>Pass</strong>
        {passes.map((p) => (
          <label key={p.id} className="row" style={{ padding: "6px 0", cursor: "pointer" }}>
            <span><input type="radio" checked={p.id === passId} onChange={() => setPassId(p.id)} style={{ width: "auto", margin: "0 8px 0 0" }} />{p.title}</span>
            <span>{kes(p.price_resident_kes)}{p.price_nonres_usd != null ? ` · USD ${(p.price_nonres_usd / 100).toFixed(0)}` : ""}</span>
          </label>
        ))}
        {pass?.inclusions?.length ? <p className="muted">Includes: {pass.inclusions.join(", ")}</p> : null}
      </div>
      <div className="card">
        <label>Date <input type="date" min={todayEat()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
        {pass && pass.max_guests > pass.min_guests && (
          <label>Guests <input type="number" min={pass.min_guests} max={pass.max_guests} value={guests} onChange={(e) => setGuests(Number(e.target.value))} /></label>
        )}
        <div className="row" style={{ gap: 8 }}>
          <button style={{ background: tier === "resident" ? "#0f5c4a" : "#8a9a93" }} onClick={() => setTier("resident")}>Kenyan / EAC resident</button>
          <button disabled={pass?.price_nonres_usd == null} style={{ background: tier === "non_resident" ? "#0f5c4a" : "#8a9a93" }} onClick={() => setTier("non_resident")}>Non-resident</button>
        </div>
        {tier === "non_resident" && <p className="muted">Non-resident prices are in USD, charged in KES at today&apos;s rate.</p>}
      </div>
      {addons.length > 0 && (
        <div className="card">
          <strong>Add-ons</strong>
          {addons.map((a) => (
            <label key={a.id} className="row" style={{ padding: "6px 0", cursor: "pointer" }}>
              <span><input type="checkbox" checked={picked.includes(a.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, a.id] : picked.filter((x) => x !== a.id))} style={{ width: "auto", margin: "0 8px 0 0" }} />
                {a.title}{a.kind === "audio_guide" ? " (offline audio guide)" : ""}</span>
              <span>{kes(a.price_kes)}</span>
            </label>
          ))}
          {addonTotal > 0 && <p className="muted">Add-ons: {kes(addonTotal)}. Audio guides download to your Trip Wallet and play offline.</p>}
        </div>
      )}
      <button disabled={busy || !pass} onClick={reserve}>{busy ? "Holding your spot…" : "Continue to M-Pesa"}</button>
      {err && <p className="err">{err}</p>}
    </main>
  );
}

function Pay({ booking, venue }: { booking: Booking; venue: Venue }) {
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "waiting" | "paid" | "failed">("idle");
  const [err, setErr] = useState<string | null>(null);
  const due = booking.total_kes + booking.fees_kes - booking.paid_kes;

  async function pay() {
    setErr(null);
    const p = normalizeKePhone(phone);
    if (!p) return setErr("Enter a Safaricom number like 0712 345 678.");
    setState("sending");
    const { data } = await sb().auth.getSession();
    const r = await fetch(`${functionsUrl}/mpesa-stk`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: anonKey, Authorization: `Bearer ${data.session?.access_token}`, "Idempotency-Key": crypto.randomUUID() },
      body: JSON.stringify({ booking_id: booking.id, phone: p }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setState("idle"); return setErr(j.error === "hold_expired" ? "Your 10-minute hold expired. Go back and start again." : "M-Pesa didn't accept the request. Try again."); }
    setState("waiting");
    const started = Date.now();
    const poll = async () => {
      const { data: pay } = await sb().from("payments").select("status").eq("id", j.payment_id).maybeSingle();
      if (pay?.status === "success") return setState("paid");
      if (pay && ["failed", "cancelled", "timeout"].includes(pay.status)) { setState("failed"); return; }
      if (Date.now() - started < 120_000) setTimeout(poll, 3000); else setState("failed");
    };
    poll();
  }

  if (state === "paid") return (
    <main>
      <h1>You&apos;re booked</h1>
      <p>{venue.name} · ref {booking.short_code}</p>
      <p className="muted">Open the Mizani app and sync your Trip Wallet: your signed pass, offline map and any audio guide land there and work with no signal.</p>
    </main>
  );
  return (
    <main>
      <h1>Pay with M-Pesa</h1>
      <p className="muted">{venue.name} · ref {booking.short_code} · held until {nairobi(booking.hold_expires_at)} (Nairobi)</p>
      <div className="card">
        <div className="row"><strong>Total</strong><strong>{kes(due)}</strong></div>
        <input inputMode="tel" placeholder="M-Pesa number" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <button disabled={state === "sending" || state === "waiting"} onClick={pay}>
          {state === "sending" ? "Sending…" : state === "waiting" ? "Enter your PIN on your phone…" : `Pay ${kes(due)}`}
        </button>
        {state === "failed" && <p className="err">The payment didn&apos;t go through. You can try again while your hold lasts.</p>}
        {err && <p className="err">{err}</p>}
      </div>
    </main>
  );
}

function bookingError(m: string): string {
  if (m.includes("sold_out")) return "That date is sold out. Try another day.";
  if (m.includes("residents_only")) return "This pass is for residents only.";
  if (m.includes("resident_rejected")) return "Your resident check wasn't approved, so book at the non-resident rate.";
  if (m.includes("no_inventory") || m.includes("not_available")) return "That date isn't open for booking yet.";
  if (m.includes("guests")) return "Check the number of guests for this pass.";
  if (m.includes("fx_rate_missing")) return "Non-resident pricing is unavailable right now. Try again later.";
  if (m.includes("date_in_past")) return "Pick today or a later date.";
  return "Couldn't hold your spot. Try again.";
}
