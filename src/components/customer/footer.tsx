import Link from "next/link";
import { Mail, MessageCircle, Send } from "lucide-react";

interface FooterProps {
  siteName?: string;
  description?: string;
  contactWhatsapp?: string | null;
  contactEmail?: string | null;
  contactTelegram?: string | null;
}

export function Footer({
  siteName = "NexaTopup",
  description = "Platform top-up game otomatis dengan verifikasi pembayaran terenkripsi dan pengiriman produk digital real-time.",
  contactWhatsapp,
  contactEmail,
  contactTelegram,
}: FooterProps) {
  return (
    <footer className="mt-20 border-t border-border bg-navy text-navy-foreground">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2.5">
              <img src="/images/logo.svg" alt={siteName} className="h-9 w-9 rounded-xl" />
              <span className="text-lg font-bold tracking-tight text-white">{siteName}</span>
            </div>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-300">{description}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {["QRIS", "BRI VA", "BNI VA", "Mandiri VA", "OVO", "DANA", "ShopeePay", "Alfamart"].map((m) => (
                <span
                  key={m}
                  className="rounded-md border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-medium text-slate-200"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">Navigasi</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              <li>
                <Link href="/" className="hover:text-sky-300 transition-colors">
                  Beranda
                </Link>
              </li>
              <li>
                <Link href="/#katalog" className="hover:text-sky-300 transition-colors">
                  Katalog Game
                </Link>
              </li>
              <li>
                <Link href="/transactions" className="hover:text-sky-300 transition-colors">
                  Riwayat Transaksi
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-sky-300 transition-colors">
                  Pusat Bantuan
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-semibold text-white">Kontak Resmi</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {contactWhatsapp ? (
                <li className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-sky-400" />
                  <span>{contactWhatsapp}</span>
                </li>
              ) : null}
              {contactEmail ? (
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-sky-400" />
                  <span>{contactEmail}</span>
                </li>
              ) : null}
              {contactTelegram ? (
                <li className="flex items-center gap-2">
                  <Send className="h-4 w-4 text-sky-400" />
                  <span>{contactTelegram}</span>
                </li>
              ) : null}
              {!contactWhatsapp && !contactEmail && !contactTelegram && (
                <li className="text-slate-400">Atur kontak resmi di Panel Admin → Pengaturan Website.</li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} {siteName}. Seluruh hak cipta dilindungi.</p>
          <p>Didukung arsitektur otomatis Digiflazz & Tripay.</p>
        </div>
      </div>
    </footer>
  );
}
