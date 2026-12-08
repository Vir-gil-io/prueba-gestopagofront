const PUNTOS = '••••';

/** "1234567890" → "•••• 7890". Un valor de `visibles` caracteres o menos se oculta completo. */
export function enmascararFinal(valor: string, visibles = 4): string {
  if (valor.length <= visibles) {
    return PUNTOS;
  }
  return `${PUNTOS} ${valor.slice(-visibles)}`;
}
