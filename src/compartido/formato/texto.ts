/** Para buscar sin que importen acentos, mayúsculas, espacios de sobra ni el tipo de apóstrofo. */
export function sinAcentos(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’‘`]/g, "'")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}
