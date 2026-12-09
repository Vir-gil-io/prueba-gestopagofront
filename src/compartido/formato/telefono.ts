/** Agrupa 3-3-4 mientras se escribe: "5512" → "551 2", "5512345" → "551 234 5". Recibe solo dígitos. */
export function agruparTelefono(digitos: string): string {
  return [digitos.slice(0, 3), digitos.slice(3, 6), digitos.slice(6, 10)].filter(Boolean).join(' ');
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

/** "5512345678" → "551 234 5678". Otro largo se devuelve igual. */
export function formatearTelefono(digitos: string): string {
  if (!/^\d{10}$/.test(digitos)) {
    return digitos;
  }
  return agruparTelefono(digitos);
}
