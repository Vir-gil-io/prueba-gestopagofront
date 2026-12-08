const PESOS = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

/** 1000 → "$1,000.00". */
export function formatearMonto(valor: number): string {
  return PESOS.format(valor);
}

export function aCentavos(valor: number): number {
  return Math.round(valor * 100);
}

/** Suma en centavos enteros para evitar errores de punto flotante (0.1 + 0.2). */
export function sumarMontos(...valores: number[]): number {
  return valores.reduce((total, valor) => total + aCentavos(valor), 0) / 100;
}
