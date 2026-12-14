import Link from 'next/link';

export const metadata = {
  title: 'Policies & Legal | Seva Bot — GreenTech Innovations',
  description:
    'Privacy Policy, Terms of Service, Cancellation & Refund Policy, and Delivery Terms for Seva Bot by GreenTech Innovations.',
};

export default function PoliciesPage() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              GreenTech Innovations • UDYAM-TN-28-0239458
            </p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight text-white">
              Seva Bot — Legal &amp; Policies
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Last Updated: December 14, 2026 • Tiruppur, Tamil Nadu, India
            </p>
          </div>
          <Link
            href="/"
            className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/20"
          >
            &larr; Back to Seva Bot
          </Link>
        </div>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
          <h2 className="text-xl font-semibold text-emerald-300">1. Privacy Policy</h2>
          <p className="text-sm leading-relaxed text-slate-300">
            GreenTech Innovations operates the Seva Bot web application and Android app
            (&ldquo;Platform&rdquo;). We collect only the minimum information required to connect
            farmers, marketers, transporters, and verified agricultural officials: name, phone
            number, district/location, crop listing details, and order records.
          </p>
          <ul className="list-disc pl-5 text-sm space-y-1.5 text-slate-300">
            <li>
              <strong>Payments:</strong> All online payments and escrow checkouts are processed
              securely via Razorpay. Seva Bot does not store card numbers, CVV, or UPI PINs.
            </li>
            <li>
              <strong>AI Advisory:</strong> Crop, market, and profit prompts submitted in the
              Farmer AI tab are processed to generate agricultural insights and are not sold to
              third parties.
            </li>
            <li>
              <strong>Data Requests:</strong> You may request correction or deletion of your
              account data anytime by emailing{' '}
              <a
                href="mailto:dineshofficial207@gmail.com"
                className="text-emerald-400 underline"
              >
                dineshofficial207@gmail.com
              </a>
              .
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
          <h2 className="text-xl font-semibold text-emerald-300">2. Terms &amp; Conditions</h2>
          <p className="text-sm leading-relaxed text-slate-300">
            By accessing or using Seva Bot, you agree to provide accurate crop quality, quantity,
            pricing, and delivery information. Seva Bot acts as a digital facilitation and
            advisory platform; users are responsible for complying with applicable local
            agricultural and trade regulations in India.
          </p>
          <ul className="list-disc pl-5 text-sm space-y-1.5 text-slate-300">
            <li>
              Fraudulent listings, unauthorized account access, or misuse of escrow workflows will
              result in immediate account suspension.
            </li>
            <li>
              AI-generated market and profit insights are decision-support tools and should be
              paired with local agronomic judgment.
            </li>
            <li>
              Disputes are subject to the jurisdiction of courts in Tiruppur / Coimbatore, Tamil
              Nadu, India.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
          <h2 className="text-xl font-semibold text-emerald-300">
            3. Cancellation &amp; Refund Policy
          </h2>
          <ul className="list-disc pl-5 text-sm space-y-1.5 text-slate-300">
            <li>
              <strong>Produce &amp; Escrow Orders:</strong> Orders may be cancelled before
              transporter dispatch. Approved cancellations carry a{' '}
              <strong>10% cancellation &amp; platform handling fee</strong>, and the remaining 90%
              is refunded to the original payment method.
            </li>
            <li>
              <strong>Digital AI Unlocks:</strong> Paid Farmer AI unlocks (Market &amp; Weather
              Intelligence and Profit Optimization) are delivered digitally immediately upon
              payment and are non-refundable once accessed, unless a verified technical failure
              prevents delivery.
            </li>
            <li>
              <strong>Refund Timeline:</strong> Approved refunds are initiated via Razorpay and
              credited within <strong>5&ndash;7 business days</strong> depending on your bank.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-3">
          <h2 className="text-xl font-semibold text-emerald-300">
            4. Delivery &amp; Fulfillment Policy
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Digital AI reports are unlocked instantaneously on-screen after payment confirmation.
            Physical agricultural produce orders are fulfilled through registered Seva Bot
            transporters based on distance-slab rates and scheduled pickup/drop-off windows
            visible in the Marketer and Transporter dashboards.
          </p>
        </section>

        <footer className="rounded-2xl border border-slate-800 bg-slate-900/40 p-6 text-sm text-slate-300 space-y-1">
          <p className="font-semibold text-white">Grievance &amp; Support Contact</p>
          <p>GreenTech Innovations (Founder: Dinesh S)</p>
          <p>Vanjipalayam, Pudupalayam, Tiruppur &ndash; 641663, Tamil Nadu, India</p>
          <p>
            Email:{' '}
            <a href="mailto:dineshofficial207@gmail.com" className="text-emerald-400 underline">
              dineshofficial207@gmail.com
            </a>{' '}
            | Phone: +91 6381081150
          </p>
        </footer>
      </div>
    </main>
  );
}