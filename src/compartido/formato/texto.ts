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

/** "JUAN PEREZ" → "Juan Perez". Spring guarda los nombres en mayúsculas y sin acentos. */
export function enTitulo(valor: string): string {
  return valor
    .toLocaleLowerCase('es-MX')
    .split(/\s+/)
    .filter(Boolean)
    .map((palabra) => palabra.charAt(0).toLocaleUpperCase('es-MX') + palabra.slice(1))
    .join(' ');
}
