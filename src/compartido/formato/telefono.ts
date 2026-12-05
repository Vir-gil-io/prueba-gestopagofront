/** "5512345678" → "55 1234 5678". Otro largo se devuelve igual. */
export function formatearTelefono(digitos: string): string {
  if (!/^\d{10}$/.test(digitos)) {
    return digitos;
  }
  return `${digitos.slice(0, 2)} ${digitos.slice(2, 6)} ${digitos.slice(6)}`;
}
