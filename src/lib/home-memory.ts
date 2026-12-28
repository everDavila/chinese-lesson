// Cuánto recuerda el navegador el inicio ya armado (segundos). Vence con el valor más corto
// de lo que lee la página, así que el perfil (page.tsx) y la foto (student-home-data.ts)
// comparten este. Una hora, para que también cubra una práctica larga: lo que se practica en
// este navegador se recalcula igual (HomeRefresher); lo hecho en otro dispositivo, o lo que
// venza entretanto, puede tardar hasta una hora en verse.
export const HOME_MEMORY = { stale: 3600, revalidate: 3600, expire: 3600 };
