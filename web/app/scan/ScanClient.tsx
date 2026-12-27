"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { bootstrap, checkCode, checkToken, device, forget, queue, sync, todayEat, type Device, type Verdict } from "@/lib/scanner";

export default function ScanClient() {
  const [dev, setDev] = useState<Device | null>(null);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const [note, setNote] = useState<string | null>(null);

  const refresh = useCallback(() => { setDev(device()); setPending(queue().length); }, []);

  const trySync = useCallback(async () => {
    if (!navigator.onLine || !device()) return;
    try {
      const r = await sync();
      if (r.conflicts.length) setNote(`Server flagged: ${r.conflicts.join(", ")}`);
    } catch { /* offline or server down: keep the queue */ }
    refresh();
  }, [refresh]);

  useEffect(() => {
    refresh();
    setReady(true);
    setOnline(navigator.onLine);
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    const on = () => { setOnline(true); trySync(); };
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    const t = setInterval(trySync, 30_000);
    trySync();
    return () => { window.removeEventListener("online", on); window.removeEventListener("offline", off); clearInterval(t); };
  }, [refresh, trySync]);

  if (!ready) return <main><p className="muted">Loading…</p></main>;
  if (!dev) return <Setup onDone={refresh} />;

  return (
    <main>
      <div className="row">
        <div>
          <p className="muted" style={{ margin: 0 }}>Gate scanner · {todayEat()}</p>
          <h1>{dev.venue.name}</h1>
        </div>
        <span className="pill">{online ? "Online" : "Offline"}</span>
      </div>
      <p className="muted">{pending ? `${pending} entries waiting to sync` : "All entries synced"} · {dev.bookings.length} bookings cached</p>
      {note && <p className="err">{note}</p>}
      <Scanner onScan={refresh} />
      <div className="card">
        <button onClick={trySync} disabled={!online}>Sync now</button>
        <p className="muted" style={{ marginBottom: 0 }}>
          <a href="#" onClick={(e) => { e.preventDefault(); if (queue().length && !confirm("Unsynced entries will be lost. Sign this device out?")) return; forget(); refresh(); }}>Sign this device out</a>
        </p>
      </div>
    </main>
  );
}

function Setup({ onDone }: { onDone: () => void }) {
  const [id, setId] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function go() {
    setBusy(true); setErr(null);
    try { await bootstrap(id.trim(), pin.trim()); onDone(); }
    catch (e) { setErr(e instanceof Error && e.message === "invalid_device_or_pin" ? "Device ID or PIN is wrong." : "Couldn't reach Mizani. Setup needs signal once."); }
    finally { setBusy(false); }
  }
  return (
    <main>
      <h1>Set up gate scanner</h1>
      <p className="muted">Use the device ID and PIN from the merchant portal. After setup, scanning works with no signal.</p>
      <div className="card">
        <input placeholder="Device ID" value={id} onChange={(e) => setId(e.target.value)} />
        <input placeholder="PIN" inputMode="numeric" type="password" value={pin} onChange={(e) => setPin(e.target.value)} />
        <button onClick={go} disabled={busy || !id || !pin}>{busy ? "Checking…" : "Set up"}</button>
        {err && <p className="err">{err}</p>}
      </div>
    </main>
  );
}

function Scanner({ onScan }: { onScan: () => void }) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const busy = useRef(false);
  const last = useRef<{ t: string; at: number } | null>(null);

  const show = useCallback((v: Verdict) => {
    setVerdict(v);
    if (navigator.vibrate) navigator.vibrate(v.ok ? 120 : [80, 60, 80]);
    onScan();
  }, [onScan]);

  useEffect(() => {
    if (!camera) return;
    let scanner: { stop: () => Promise<void>; clear: () => void } | null = null;
    let stopped = false;
    import("html5-qrcode").then(({ Html5Qrcode }) => {
      if (stopped) return;
      const s = new Html5Qrcode("qr-reader");
      scanner = s;
      s.start({ facingMode: "environment" }, { fps: 8, qrbox: 240 }, async (text) => {
        const now = Date.now();
        if (busy.current || (last.current && last.current.t === text && now - last.current.at < 4000)) return;
        busy.current = true;
        last.current = { t: text, at: now };
        show(await checkToken(text));
        busy.current = false;
      }, () => undefined).catch(() => setCamera(false));
    });
    return () => { stopped = true; scanner?.stop().then(() => scanner?.clear()).catch(() => undefined); };
  }, [camera, show]);

  return (
    <>
      {verdict && (
        <div className="card" style={{ background: verdict.ok ? "#0f5c4a" : "#a12a1b", color: "#fff", textAlign: "center" }}>
          <div style={{ fontSize: "2rem", fontWeight: 700 }}>{verdict.ok ? "ADMIT" : "STOP"}</div>
          {verdict.ok ? <div>{verdict.holder} · {verdict.guests} guests · {verdict.code}</div> : <div>{verdict.reason}</div>}
        </div>
      )}
      <div className="card">
        {camera ? <div id="qr-reader" style={{ width: "100%" }} /> : <button onClick={() => setCamera(true)}>Scan QR</button>}
      </div>
      <div className="card">
        <strong>Backup code</strong>
        <input placeholder="8-character code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={8} />
        <button onClick={() => { show(checkCode(code)); setCode(""); }} disabled={code.length < 8}>Check code</button>
      </div>
    </>
  );
}
