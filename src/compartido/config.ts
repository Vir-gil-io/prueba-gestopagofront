/** Inactividad que cierra la sesión. Debe coincidir con SESION_INACTIVIDAD de Spring (15 min). */
export const INACTIVIDAD_MS = 15 * 60_000;

/**
 * Duración máxima de una sesión aunque siga en uso. Debe coincidir con SESION_DURACION_MAXIMA de Spring (8 h). Solo
 * se usa en los textos: el momento exacto llega en `expiraMaximo`.
 */
export const DURACION_MAXIMA_MS = 8 * 3_600_000;

/**
 * Spring escribe `ultimo_uso` solo si pasó al menos este tiempo desde el valor guardado. Debe coincidir con
 * `seguridad.sesion.intervalo-ultimo-uso` de Spring (1 min por omisión).
 */
export const INTERVALO_ULTIMO_USO_MS = 60_000;

/** Cada cuánto se consulta la sesión con la pestaña visible. */
export const LATIDO_MS = 60_000;

/** Cuánto antes de cerrar por inactividad aparece el aviso "Seguir aquí". */
export const AVISO_INACTIVIDAD_MS = 120_000;

/** Tras cuánto tiempo de espera se avisa que el servidor está despertando. */
export const AVISO_LENTO_MS = 4_000;
