/** Inactividad que cierra la sesión. Debe coincidir con SESION_INACTIVIDAD de Spring (15 min). */
export const INACTIVIDAD_MS = 15 * 60_000;

/** Cada cuánto se consulta la sesión con la pestaña visible. */
export const LATIDO_MS = 60_000;

/** Cuánto antes de cerrar por inactividad aparece el aviso "Seguir aquí". */
export const AVISO_INACTIVIDAD_MS = 120_000;

/** Tras cuánto tiempo de espera se avisa que el servidor está despertando. */
export const AVISO_LENTO_MS = 4_000;
