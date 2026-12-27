import { SELLER, pending } from "@/lib/seller";

export const metadata = { title: "Privacy policy · Mizani" };

export default function Privacy() {
  return (
    <main style={{ maxWidth: 760 }}>
      <h1>Privacy policy</h1>
      <p className="muted">Last updated 27 December 2026. Written for the Kenya Data Protection Act, 2019.</p>

      <h2>Who we are</h2>
      <p>Mizani is operated by {pending(SELLER.name, "Company name")}, {pending(SELLER.address, "registered address")}. We are the data controller for the personal data described here. ODPC registration: {pending(SELLER.odpc, "ODPC number")}. Contact: {pending(SELLER.email, "support email")}.</p>

      <h2>What we collect and why</h2>
      <ul>
        <li><strong>Account:</strong> your email, and your name and photo if you sign in with Google. To sign you in and show your bookings.</li>
        <li><strong>Phone number:</strong> the M-Pesa number you pay with. To send the M-Pesa payment request and match the payment to your booking.</li>
        <li><strong>Bookings and payments:</strong> venue, pass, date, guests, amounts, M-Pesa receipts. To issue your pass, pay venues and meet tax and accounting duties.</li>
        <li><strong>Resident check (optional):</strong> an image of your national ID, EAC passport or alien ID if you ask for resident rates. Reviewed by our staff, then deleted as soon as a decision is made. Only the result is kept.</li>
        <li><strong>Split-pay and groups:</strong> names and masked phone numbers of people in a split, and members of company or chama groups, so everyone can see who has paid. Company KRA PINs appear on invoices.</li>
        <li><strong>Notifications:</strong> a device token so we can send the Thursday Weekend Drop alert. You can turn notifications off in your phone settings.</li>
        <li><strong>Gate scans:</strong> when your pass is scanned we record the time and gate device, to stop a pass being used twice.</li>
      </ul>
      <p>We don&apos;t sell your data and we don&apos;t use advertising trackers. The app saves your passes, offline maps and audio guides on your phone so they work without signal.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><strong>The venue you booked:</strong> the name on the booking, guest count, date and booking code, so they can admit you.</li>
        <li><strong>Safaricom (M-Pesa Daraja):</strong> your phone number and the amount, to process payment.</li>
        <li><strong>Service providers that host the service:</strong> Supabase (database and sign-in), Cloudflare (website and file storage), Google (sign-in, Firebase notifications) and Mapbox (maps). They process data only to run Mizani. Some of these store data outside Kenya, under safeguards the Act requires.</li>
        <li><strong>Authorities</strong> when the law requires it.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>Account details stay while you have an account. ID images are deleted right after review. Booking and payment records are kept as long as Kenyan tax law requires, even after you delete your account, without your name.</p>

      <h2>Your rights</h2>
      <p>You can ask to see, correct or delete your personal data, object to processing, or ask for a copy. Delete your account any time in the app (Me → Delete my account) or at <a href="/account/delete/">/account/delete</a>. You can also complain to the Office of the Data Protection Commissioner (ODPC).</p>

      <h2>Children</h2>
      <p>Mizani is for people aged 18 and over. A booking for a family is made by an adult.</p>

      <h2>Security</h2>
      <p>Data is encrypted in transit, passes are cryptographically signed, and staff and admin access needs two-factor sign-in.</p>
    </main>
  );
}
