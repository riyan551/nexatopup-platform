import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/customer/navbar";
import { Footer } from "@/components/customer/footer";
import { Card, CardContent } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function HelpPage() {
  const settings = await prisma.websiteSetting.findUnique({ where: { id: "default" } });
  const lines = (settings?.helpContent || "").split("\n");

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar siteName={settings?.siteName} logoUrl={settings?.logoUrl} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Pusat Bantuan</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Panduan lengkap transaksi otomatis dan keamanan pembayaran di {settings?.siteName || "NexaTopup"}.
        </p>

        <Card className="mt-8">
          <CardContent className="space-y-3 p-6 sm:p-8 text-sm leading-relaxed text-foreground">
            {lines.map((line, i) => {
              if (line.startsWith("### ")) {
                return (
                  <h2 key={i} className="pt-3 text-lg font-bold text-foreground">
                    {line.replace("### ", "")}
                  </h2>
                );
              }
              if (!line.trim()) return <div key={i} className="h-1" />;
              return (
                <p key={i} className="text-muted-foreground">
                  {line}
                </p>
              );
            })}
          </CardContent>
        </Card>
      </main>
      <Footer
        siteName={settings?.siteName}
        description={settings?.description}
        contactWhatsapp={settings?.contactWhatsapp}
        contactEmail={settings?.contactEmail}
        contactTelegram={settings?.contactTelegram}
      />
    </div>
  );
}
