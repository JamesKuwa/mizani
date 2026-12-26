// Safaricom → POST /functions/v1/mpesa-callback?t=<MPESA_CALLBACK_TOKEN>
// Always answer 200 {ResultCode:0} so Safaricom stops retrying; record everything.
import { admin, env, json } from "../_shared/util.ts";

const ack = () => json({ ResultCode: 0, ResultDesc: "Accepted" });

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (url.searchParams.get("t") !== env("MPESA_CALLBACK_TOKEN")) {
    return json({ ResultCode: 1, ResultDesc: "Unauthorized" }, 401);
  }

  // deno-lint-ignore no-explicit-any
  let payload: any;
  try {
    payload = await req.json();
  } catch {
    return ack();
  }

  const cb = payload?.Body?.stkCallback;
  if (!cb?.CheckoutRequestID) return ack();

  const db = admin();
  const { data: pay } = await db.from("payments")
    .select("id,status,amount_kes,booking_id").eq("checkout_request_id", cb.CheckoutRequestID).maybeSingle();
  if (!pay) {
    console.warn("unknown checkout", cb.CheckoutRequestID);
    return ack();
  }
  if (pay.status === "success") return ack(); // duplicate callback

  const code = Number(cb.ResultCode);
  if (code !== 0) {
    // 1032 = cancelled by user, 1037 = timeout / unreachable, 1 = insufficient funds, 2001 = wrong PIN
    const status = code === 1032 ? "cancelled" : code === 1037 ? "timeout" : "failed";
    await db.from("payments").update({
      status,
      result_code: code,
      result_desc: cb.ResultDesc,
      raw_callback: payload,
      updated_at: new Date().toISOString(),
    }).eq("id", pay.id);
    return ack();
  }

  const items: { Name: string; Value?: string | number }[] = cb.CallbackMetadata?.Item ?? [];
  const get = (n: string) => items.find((i) => i.Name === n)?.Value;
  const receipt = String(get("MpesaReceiptNumber") ?? "");
  const amountKes = Number(get("Amount") ?? 0);

  const { error } = await db.rpc("apply_payment_success", {
    p_checkout_request_id: cb.CheckoutRequestID,
    p_receipt: receipt,
    p_amount_kes: Math.round(amountKes * 100),
    p_raw: payload,
  });
  if (error) console.error("apply_payment_success", error);

  return ack();
});
