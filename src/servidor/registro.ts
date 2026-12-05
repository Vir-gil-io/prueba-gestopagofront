import 'server-only';

export interface EventoRegistro {
  nivel: 'info' | 'warn' | 'error';
  idPeticion: string;
  ruta: string;
  estado: number;
  duracionMs: number;
  tipo?: string;
}

/**
 * Escribe una línea JSON por evento. Se copian solo las claves permitidas: nunca cuerpos, encabezados,
 * cookies, JWT ni datos personales, aunque el llamador los pase por error.
 */
export function registrar(evento: EventoRegistro): void {
  const linea: Record<string, string | number> = {
    fecha: new Date().toISOString(),
    nivel: evento.nivel,
    idPeticion: evento.idPeticion,
    ruta: evento.ruta,
    estado: evento.estado,
    duracionMs: evento.duracionMs,
  };
  if (evento.tipo) {
    linea.tipo = evento.tipo;
  }
  // Se busca al escribir (no al importar) para respetar cualquier sustitución de console.
  console[evento.nivel](JSON.stringify(linea));
}
