/** Agrupa mientras se escribe: "551" → "55 1", "5512345" → "55 1234 5". Recibe solo dígitos. */
export function agruparTelefono(digitos: string): string {
  return [digitos.slice(0, 2), digitos.slice(2, 6), digitos.slice(6, 10)].filter(Boolean).join(' ');
}

/** "5512345678" → "55 1234 5678". Otro largo se devuelve igual. */
export function formatearTelefono(digitos: string): string {
  if (!/^\d{10}$/.test(digitos)) {
    return digitos;
  }
  return `${digitos.slice(0, 2)} ${digitos.slice(2, 6)} ${digitos.slice(6)}`;
}
