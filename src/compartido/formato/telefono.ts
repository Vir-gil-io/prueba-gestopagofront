/** Agrupa mientras se escribe: "551" → "55 1", "5512345" → "55 1234 5". Recibe solo dígitos. */
export function agruparTelefono(digitos: string): string {
  return [digitos.slice(0, 2), digitos.slice(2, 6), digitos.slice(6, 10)].filter(Boolean).join(' ');
}

/** Solo los dígitos, sin lada internacional si se pegó con ella (+52 o +52 1). Máximo 10. */
export function digitosTelefono(texto: string): string {
  const digitos = texto.replace(/\D/g, '');
  if (digitos.length === 12 && digitos.startsWith('52')) {
    return digitos.slice(2);
  }
  if (digitos.length === 13 && digitos.startsWith('521')) {
    return digitos.slice(3);
  }
  return digitos.slice(0, 10);
}

/** "5512345678" → "55 1234 5678". Otro largo se devuelve igual. */
export function formatearTelefono(digitos: string): string {
  if (!/^\d{10}$/.test(digitos)) {
    return digitos;
  }
  return `${digitos.slice(0, 2)} ${digitos.slice(2, 6)} ${digitos.slice(6)}`;
}
