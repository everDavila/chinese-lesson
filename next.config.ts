import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Solo en desarrollo: permite abrir el servidor desde otros dispositivos de
  // la red de casa (p. ej. el celular en http://192.168.x.x:3000).
  allowedDevOrigins: ["192.168.*.*"],
  partialPrefetching: true,
  // La entrada de los alumnos se llamaba /v (votar); ahora es /live (clase en
  // vivo: votar, escribir…). /v sigue funcionando para los códigos y enlaces ya
  // repartidos. Temporal (307): si algún día se quita, el navegador no la recuerda.
  async redirects() {
    return [
      { source: "/v", destination: "/live", permanent: false },
      { source: "/v/:code", destination: "/live/:code", permanent: false },
      { source: "/:locale(es|en|zh)/v", destination: "/:locale/live", permanent: false },
      { source: "/:locale(es|en|zh)/v/:code", destination: "/:locale/live/:code", permanent: false },
      // El piloto «Corta la frase» pasó a llamarse «Reconoce las palabras».
      { source: "/:locale(es|en|zh)/lab/corta-la-frase", destination: "/:locale/lab/reconoce-las-palabras", permanent: false },
      // El rastreador HSK se mudó de Perfil a Aprende: /estudiante/progreso?nivel=N → /aprende/hsk/N.
      // Next pasa el resto de la consulta (vista, estado, q…) tal cual.
      ...["", "/:locale(es|en|zh)"].flatMap((pre) => [
        { source: `${pre}/estudiante/progreso`, has: [{ type: "query" as const, key: "nivel", value: "(?<nivel>[1-7])" }], destination: `${pre.replace(/\(.*\)/, "")}/aprende/hsk/:nivel`, permanent: false },
        { source: `${pre}/estudiante/progreso`, destination: `${pre.replace(/\(.*\)/, "")}/aprende/hsk/1`, permanent: false },
      ]),
    ];
  },
  // «Aprende» lee los capítulos de contenido/etimologia en tiempo de ejecución:
  // sin esto, Vercel no los incluye en la función.
  outputFileTracingIncludes: { "/**/*": ["./contenido/etimologia/**/*"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default createNextIntlPlugin()(nextConfig);
