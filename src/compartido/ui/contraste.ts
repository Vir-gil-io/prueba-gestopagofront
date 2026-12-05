const HEX = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i;

function canal(valor: string): number {
  const c = Number.parseInt(valor, 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function luminancia(color: string): number {
  const partes = HEX.exec(color);
  if (!partes) {
    throw new Error(`Color inválido: se espera #RRGGBB`);
  }
  const [, r = '', g = '', b = ''] = partes;
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
}

/** Razón de contraste WCAG 2.x entre dos colores #RRGGBB (de 1 a 21). */
export function contraste(a: string, b: string): number {
  const la = luminancia(a);
  const lb = luminancia(b);
  const [claro, oscuro] = la > lb ? [la, lb] : [lb, la];
  return (claro + 0.05) / (oscuro + 0.05);
}
