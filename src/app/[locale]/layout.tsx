import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Inter, Noto_Sans_SC, Noto_Serif_SC, Source_Serif_4 } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { HskNote } from "@/components/hsk-note";
import { NavProgress } from "@/components/nav-progress";
import { OutboxSync } from "@/components/outbox-sync";
import { RegisterSW } from "@/components/register-sw";
import { ThemeProvider } from "@/components/theme-provider";
import "../globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "latin-ext"],
});

const sourceSerif = Source_Serif_4({
  variable: "--font-source-serif",
  subsets: ["latin", "latin-ext"],
  // 400 y cursiva: entradillas y pinyin de «Lecturas» (sin ellas el navegador las imita).
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
});

// Las fuentes CJK no tienen subset "chinese": no se precargan y el navegador
// descarga solo los tramos de caracteres que la página usa.
// Son fuentes variables: con pesos sueltos ("400", "600"…) Google declara una
// @font-face por peso y tramo (303 por familia) que apuntan a los MISMOS 101
// archivos. Con el eje variable son 101 caras, mismas descargas y mismos pesos.
const notoSansSC = Noto_Sans_SC({
  variable: "--font-noto-sans-sc",
  weight: "variable",
  preload: false,
});

const notoSerifSC = Noto_Serif_SC({
  variable: "--font-noto-serif-sc",
  weight: "variable",
  preload: false,
});

export const metadata: Metadata = {
  title: "Renshi",
  description: "Vocabulario chino en contexto para enseñar en clase.",
  other: { google: "notranslate" },
  appleWebApp: { capable: true, title: "Renshi", statusBarStyle: "default" },
  icons: { apple: "/mascot/xiaomo/vector/app-icon-light-192.png" },
};

export const viewport: Viewport = {
  // Sin «cover», iOS (y la PWA instalada) deja env(safe-area-inset-*) en 0 y la
  // barra inferior queda bajo el indicador de inicio.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5F1E8" },
    { media: "(prefers-color-scheme: dark)", color: "#101416" },
  ],
};

// El HTML declara el idioma de la interfaz (zh-CN para que el navegador
// elija bien las fuentes y la voz).
const HTML_LANG = { zh: "zh-CN", es: "es", en: "en" } as const;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    // translate="no": la app ya tiene su selector de idioma, y el traductor
    // del navegador destrozaría el contenido (汉字 → "Chinese character").
    <html
      lang={HTML_LANG[locale]}
      translate="no"
      className={`${inter.variable} ${notoSansSC.variable} ${notoSerifSC.variable} ${sourceSerif.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <NextIntlClientProvider>
          {/* Claro por defecto; el botón de tema de cada cabecera cambia a oscuro. */}
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem enableColorScheme={false}>
            {children}
            <RegisterSW />
            <OutboxSync />
            {/* usePathname fuera de Suspense bloquea el prerender (Cache Components). */}
            <Suspense fallback={null}>
              <HskNote />
              <NavProgress />
              {/* Visitas por página, agregadas y sin cookies (ver /privacidad). Solo cuenta en Vercel. */}
              <Analytics />
            </Suspense>
          </ThemeProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
