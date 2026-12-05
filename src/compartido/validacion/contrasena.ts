import type { Requisito } from '@/compartido/ui/ListaRequisitos';

const codificador = new TextEncoder();

/**
 * Los siete requisitos de `@ContrasenaSegura`, en el orden en que se muestran. BCrypt solo usa 72 bytes, por eso
 * el último cuenta bytes UTF-8 y no caracteres: una "ñ" ocupa dos.
 */
export function requisitosContrasena(valor: string): Requisito[] {
  return [
    { texto: 'Al menos 8 caracteres', cumplido: valor.length >= 8 },
    { texto: 'Una letra mayúscula', cumplido: /\p{Lu}/u.test(valor) },
    { texto: 'Una letra minúscula', cumplido: /\p{Ll}/u.test(valor) },
    { texto: 'Un número', cumplido: /\p{Nd}/u.test(valor) },
    { texto: 'Un carácter especial', cumplido: /[^\p{L}\p{N}\s]/u.test(valor) },
    { texto: 'Sin espacios', cumplido: !/\s/u.test(valor) },
    { texto: 'Máximo 72 bytes', cumplido: codificador.encode(valor).length <= 72 },
  ];
}

export function cumpleContrasena(valor: string): boolean {
  return requisitosContrasena(valor).every((requisito) => requisito.cumplido);
}
