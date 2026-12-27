"use client";

import { useCallback, useEffect, useState } from "react";
import { SignInCard, useSession } from "@/lib/traveller";
import { sb } from "@/lib/supabase";
import { kes, nairobi } from "@/lib/format";

type Group = { id: string; type: "chama" | "company"; name: string; kra_pin: string | null; created_by: string };
type Member = { user_id: string; full_name: string | null; email: string; role: "owner" | "treasurer" | "member" };
type GBooking = { id: string; short_code: string; visit_date: string; guests: number; status: string; total_kes: number; paid_kes: number; passes: { title: string } | null; venues: { name: string } | null };

export default function CorporateClient() {
  const session = useSession();
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [open, setOpen] = useState<Group | null>(null);
  const [invoice, setInvoice] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data } = await sb().from("groups").select("id,type,name,kra_pin,created_by").order("name");
    setGroups((data ?? []) as Group[]);
  }, []);
  useEffect(() => {
    if (session) load();
    const q = new URLSearchParams(window.location.search).get("invoice");
    if (q) setInvoice(q);
  }, [session, load]);

  if (session === undefined) return <main><p className="muted">Loading…</p></main>;
  if (!session) return <SignInCard path="/corporate/" title="Corporate & chama retreats" blurb="Sign in with the same account you use in the Mizani app." />;
  if (invoice) return <Invoice bookingId={invoice} onBack={() => { setInvoice(null); history.replaceState(null, "", "/corporate/"); }} />;
  if (!groups) return <main><p className="muted">Loading your groups…</p></main>;
  if (open) return <GroupView group={open} me={session.user.id} onBack={() => { setOpen(null); load(); }} onInvoice={(id) => { setInvoice(id); history.replaceState(null, "", `/corporate/?invoice=${id}`); }} />;

  return (
    <main>
      <h1>Corporate & chama</h1>
      <p className="muted">Your company or chama groups. Group bookings are made in the Mizani app with &ldquo;Pay with chama&rdquo; or as a company booking.</p>
      {groups.map((g) => (
        <div className="card row" key={g.id}>
          <div><strong>{g.name}</strong><div className="muted">{g.type === "company" ? `Company${g.kra_pin ? ` · KRA PIN ${g.kra_pin}` : ""}` : "Chama"}</div></div>
          <button style={{ width: "auto" }} onClick={() => setOpen(g)}>Open</button>
        </div>
      ))}
      <NewGroup me={session.user.id} onCreated={load} />
      <p className="muted"><a href="#" onClick={(e) => { e.preventDefault(); sb().auth.signOut(); }}>Sign out</a></p>
    </main>
  );
}

function NewGroup({ me, onCreated }: { me: string; onCreated: () => void }) {
  const [type, setType] = useState<"company" | "chama">("company");
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [err, setErr] = useState<string | null>(null);
  async function create() {
    setErr(null);
    const kra = pin.trim().toUpperCase();
    if (type === "company" && kra && !/^[A-Z][0-9]{9}[A-Z]$/.test(kra)) return setErr("A KRA PIN is a letter, 9 digits and a letter, like P051234567X.");
    const { error } = await sb().from("groups").insert({ type, name: name.trim(), kra_pin: type === "company" && kra ? kra : null, created_by: me });
    if (error) return setErr(error.message);
    setName(""); setPin(""); onCreated();
  }
  return (
    <div className="card">
      <strong>New group</strong>
      <div className="row" style={{ gap: 8, marginTop: 8 }}>
        {(["company", "chama"] as const).map((t) => (
          <button key={t} style={{ background: type === t ? "#0f5c4a" : "#8a9a93" }} onClick={() => setType(t)}>{t === "company" ? "Company" : "Chama"}</button>
        ))}
      </div>
      <input placeholder={type === "company" ? "Company name as registered" : "Chama name"} value={name} onChange={(e) => setName(e.target.value)} />
      {type === "company" && <input placeholder="KRA PIN (for invoices)" value={pin} onChange={(e) => setPin(e.target.value)} maxLength={11} />}
      <button disabled={!name.trim()} onClick={create}>Create</button>
      {err && <p className="err">{err}</p>}
    </div>
  );
}

function GroupView({ group, me, onBack, onInvoice }: { group: Group; me: string; onBack: () => void; onInvoice: (id: string) => void }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [bookings, setBookings] = useState<GBooking[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"member" | "treasurer">("member");
  const [err, setErr] = useState<string | null>(null);
  const [pin, setPin] = useState(group.kra_pin ?? "");

  const load = useCallback(async () => {
    const [{ data: m }, { data: b }] = await Promise.all([
      sb().rpc("group_roster", { p_group: group.id }),
      sb().from("bookings").select("id,short_code,visit_date,guests,status,total_kes,paid_kes,passes(title),venues(name)").eq("group_id", group.id).order("visit_date", { ascending: false }),
    ]);
    setMembers((m ?? []) as Member[]);
    setBookings((b ?? []) as unknown as GBooking[]);
  }, [group.id]);
  useEffect(() => { load(); }, [load]);

  const myRole = members.find((m) => m.user_id === me)?.role;
  const admin = myRole === "owner" || myRole === "treasurer" || group.created_by === me;

  async function add() {
    setErr(null);
    const { error } = await sb().rpc("add_group_member_by_email", { p_group: group.id, p_email: email, p_role: role });
    if (error) return setErr(error.message.includes("no_account") ? "No Mizani account uses that email yet. Ask them to sign up in the app first." : error.message);
    setEmail(""); load();
  }
  async function remove(m: Member) {
    if (!confirm(`Remove ${m.full_name ?? m.email}?`)) return;
    await sb().from("group_members").delete().eq("group_id", group.id).eq("user_id", m.user_id);
    load();
  }
  async function savePin() {
    setErr(null);
    const kra = pin.trim().toUpperCase();
    if (kra && !/^[A-Z][0-9]{9}[A-Z]$/.test(kra)) return setErr("A KRA PIN is a letter, 9 digits and a letter.");
    const { error } = await sb().from("groups").update({ kra_pin: kra || null }).eq("id", group.id);
    setErr(error ? error.message : null);
  }

  return (
    <main style={{ maxWidth: 760 }}>
      <p><a href="#" onClick={(e) => { e.preventDefault(); onBack(); }}>← All groups</a></p>
      <h1>{group.name}</h1>
      <p className="muted">{group.type === "company" ? "Company" : "Chama"} · you are {myRole ?? "a member"}</p>
      {err && <p className="err">{err}</p>}

      {group.type === "company" && admin && (
        <div className="card">
          <strong>KRA PIN</strong>
          <input value={pin} onChange={(e) => setPin(e.target.value)} maxLength={11} />
          <button onClick={savePin}>Save</button>
        </div>
      )}

      <div className="card">
        <strong>Members ({members.length})</strong>
        {members.map((m) => (
          <div className="row" key={m.user_id} style={{ borderTop: "1px solid #eee", padding: "8px 0" }}>
            <div>{m.full_name ?? m.email}<div className="muted">{m.email} · {m.role}</div></div>
            {admin && m.role !== "owner" && <a href="#" onClick={(e) => { e.preventDefault(); remove(m); }}>Remove</a>}
          </div>
        ))}
        {admin && (
          <>
            <input type="email" placeholder="Add by email (must have a Mizani account)" value={email} onChange={(e) => setEmail(e.target.value)} />
            <select value={role} onChange={(e) => setRole(e.target.value as "member" | "treasurer")} style={{ marginBottom: 8 }}>
              <option value="member">Member</option><option value="treasurer">Treasurer (can pay and see invoices)</option>
            </select>
            <button disabled={!email} onClick={add}>Add member</button>
          </>
        )}
      </div>

      <div className="card">
        <strong>Group bookings</strong>
        {!bookings.length && <p className="muted">No group bookings yet.</p>}
        {bookings.map((b) => (
          <div className="row" key={b.id} style={{ borderTop: "1px solid #eee", padding: "8px 0" }}>
            <div>{b.venues?.name} · {b.passes?.title}<div className="muted">{nairobi(b.visit_date, false)} · {b.guests} guests · {b.status} · {kes(b.paid_kes)} of {kes(b.total_kes)}</div></div>
            {admin && <a href="#" onClick={(e) => { e.preventDefault(); onInvoice(b.id); }}>Invoice</a>}
          </div>
        ))}
      </div>
    </main>
  );
}

type InvoiceData = {
  booking_id: string; short_code: string; status: string; created_at: string; visit_date: string; guests: number; quantity: number;
  tier: string; subtotal_kes: number; addons_kes: number; fees_kes: number; total_kes: number; paid_kes: number;
  group: { name: string; type: string; kra_pin: string | null }; venue: string; pass: string;
  addons: { title: string; price_kes: number }[]; payments: { receipt: string | null; amount_kes: number; paid_at: string }[];
};

const SELLER = {
  name: process.env.NEXT_PUBLIC_SELLER_NAME ?? "",
  kra: process.env.NEXT_PUBLIC_SELLER_KRA_PIN ?? "",
  address: process.env.NEXT_PUBLIC_SELLER_ADDRESS ?? "",
};

function Invoice({ bookingId, onBack }: { bookingId: string; onBack: () => void }) {
  const [inv, setInv] = useState<InvoiceData | null | undefined>(undefined);
  useEffect(() => {
    sb().rpc("group_invoice", { p_booking: bookingId }).then(({ data }) => setInv((data ?? null) as InvoiceData | null));
  }, [bookingId]);
  if (inv === undefined) return <main><p className="muted">Loading…</p></main>;
  if (!inv) return <main><p>Invoice not available. Only the group&apos;s owner or treasurer can see it.</p><a href="#" onClick={(e) => { e.preventDefault(); onBack(); }}>Back</a></main>;
  const row = (l: string, v: string) => <div className="row" style={{ padding: "4px 0" }}><span>{l}</span><span>{v}</span></div>;
  return (
    <main style={{ maxWidth: 720, background: "#fff" }}>
      <p className="no-print"><a href="#" onClick={(e) => { e.preventDefault(); onBack(); }}>← Back</a> · <a href="#" onClick={(e) => { e.preventDefault(); window.print(); }}>Print or save as PDF</a></p>
      <h1>Booking invoice</h1>
      <p className="muted">Ref {inv.short_code} · issued {nairobi(new Date().toISOString(), false)} · booked {nairobi(inv.created_at)}</p>
      <div className="row" style={{ alignItems: "flex-start", margin: "16px 0" }}>
        <div><strong>From</strong><div>{SELLER.name || "Mizani"}</div>{SELLER.kra ? <div>KRA PIN {SELLER.kra}</div> : <div className="muted">Seller registration pending</div>}{SELLER.address && <div>{SELLER.address}</div>}</div>
        <div style={{ textAlign: "right" }}><strong>Billed to</strong><div>{inv.group.name}</div>{inv.group.kra_pin && <div>KRA PIN {inv.group.kra_pin}</div>}</div>
      </div>
      <div className="card" style={{ boxShadow: "none", border: "1px solid #eee" }}>
        {row(`${inv.venue}: ${inv.pass} (${inv.tier === "resident" ? "resident" : "non-resident"} rate)`, kes(inv.subtotal_kes))}
        <div className="muted">Visit {nairobi(inv.visit_date, false)} · {inv.guests} guests · qty {inv.quantity}</div>
        {inv.addons.map((a) => row(a.title, kes(a.price_kes)))}
        {inv.fees_kes > 0 && row("Split-pay fee", kes(inv.fees_kes))}
        <hr />
        {row("Total", kes(inv.total_kes + inv.fees_kes))}
        {row("Paid", kes(inv.paid_kes))}
        {row("Balance", kes(Math.max(0, inv.total_kes + inv.fees_kes - inv.paid_kes)))}
      </div>
      {inv.payments.length > 0 && (
        <div className="card" style={{ boxShadow: "none", border: "1px solid #eee" }}>
          <strong>M-Pesa payments</strong>
          {inv.payments.map((p, i) => row(`${p.receipt ?? "—"} · ${nairobi(p.paid_at)}`, kes(p.amount_kes)))}
        </div>
      )}
      <p className="muted">Amounts in Kenya shillings. This is a booking invoice, not an eTIMS tax invoice.</p>
      <style>{`@media print { .no-print { display: none } body { background: #fff } }`}</style>
    </main>
  );
}
