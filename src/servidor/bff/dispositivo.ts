import 'server-only';

type Regla = [RegExp, string];

// El orden importa: Edge y Opera dicen "Chrome"; Chrome dice "Safari"; iPhone dice "Mac OS X".
const NAVEGADORES: Regla[] = [
  [/Edg(A|iOS)?\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const SISTEMAS: Regla[] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/CrOS/, 'ChromeOS'],
  [/Mac OS X|Macintosh/, 'Mac'],
  [/Linux/, 'Linux'],
];

function buscar(agente: string, reglas: Regla[]): string | null {
  return reglas.find(([patron]) => patron.test(agente))?.[1] ?? null;
}

/** Nombre legible del dispositivo para la lista de sesiones y los avisos de acceso (Spring acepta 60). */
export function describirDispositivo(userAgent: string | null): string {
  const agente = userAgent ?? '';
  const navegador = buscar(agente, NAVEGADORES);
  const sistema = buscar(agente, SISTEMAS);
  let descripcion = 'Navegador web';
  if (navegador && sistema) {
    descripcion = `${navegador} en ${sistema}`;
  } else if (navegador) {
    descripcion = navegador;
  } else if (sistema) {
    descripcion = `Navegador en ${sistema}`;
  }
  return descripcion.slice(0, 60);
}
