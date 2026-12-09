import { http, HttpResponse } from 'msw';

/** Spring despierto: la salud que el BFF consulta antes de llamarlo para no chocar con el arranque de Render. */
export function saludSpring(url: string) {
  return http.get(`${url}/actuator/health`, () => HttpResponse.json({ status: 'UP' }));
}
