// Única fuente de verdad: public/mascot/xiaomo/manifest.json. Aquí solo se le da
// forma para el componente; no se copia nada (antes había una copia generada
// que podía desincronizarse).
import manifest from '../../../public/mascot/xiaomo/manifest.json';

export const xiaomoConfig = {
  assets: manifest.assets,
  css: manifest.motion.animations,
  frames: manifest.motion.frameAnimations,
  icon: manifest.icon,
};
