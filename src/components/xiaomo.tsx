import Image from "next/image";
import manifest from "../../public/mascot/xiaomo/manifest.json";
import { cn } from "@/lib/utils";

// Mascota de Renshi. Una sola imagen transparente por pose sirve a ambos
// temas: el halo del modo oscuro y los movimientos viven en
// public/mascot/xiaomo/motion/xiaomo.css (importado en globals.css).
// Reglas completas en AGENTS.md → «Xiaomo».

export type XiaomoPose = keyof typeof manifest.assets;
export type XiaomoMotion = keyof typeof manifest.motion.animations;

type Props = {
  pose?: XiaomoPose;
  /** Lado visible en píxeles CSS. Con ≤128 se sirve el WebP de 256; si no, el de 512. */
  size?: number;
  /** Sin `motion` la mascota es estática. Respeta prefers-reduced-motion por CSS. */
  motion?: XiaomoMotion;
  /** Vacío = decorativa. Si comunica un estado, el texto accesible va aquí. */
  alt?: string;
  className?: string;
  priority?: boolean;
};

export function Xiaomo({ pose = "default", size = 128, motion, alt = "", className, priority }: Props) {
  const res = size <= 128 ? 256 : 512;
  return (
    <Image
      src={`/mascot/xiaomo/${res}/${pose}.webp`}
      alt={alt}
      width={size}
      height={size}
      priority={priority}
      // WebP ya optimizado y transparente: sin re-codificar (sin filtros ni recortes).
      unoptimized
      data-motion={motion}
      className={cn("xiaomo", className)}
    />
  );
}
