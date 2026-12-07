import { expect, ipAleatoria, test } from './soporte/prueba';
import { registrarCliente } from './soporte/api';
import { esperarCorreo } from './soporte/buzon';
import { ingresar } from './soporte/ui';

test('entrarEnOtroNavegadorPideCerrarLaSesionAnteriorYLaInvalida', async ({ browser }) => {
  // B entra segundos después de A: su código sale al terminar la espera de 60 s entre envíos del mismo usuario.
  test.slow();
  const cliente = await registrarCliente();
  // Dos contextos son dos navegadores distintos: no comparten cookies ni almacenamiento.
  const contextoA = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': ipAleatoria() } });
  const contextoB = await browser.newContext({ extraHTTPHeaders: { 'X-Forwarded-For': ipAleatoria() } });
  const a = await contextoA.newPage();
  const b = await contextoB.newPage();

  await ingresar(a, cliente.correo, cliente.password);
  await expect(a).toHaveURL(/\/catalogo$/);

  const desde = new Date();
  const ingresoB = await ingresar(b, cliente.correo, cliente.password, { reemplazar: true });
  expect(ingresoB.esperoPrimerEnvio, 'B entró a menos de 60 s del código de A').toBe(true);
  await expect(b).toHaveURL(/\/catalogo$/);

  // La sesión de A la invalidó el servidor: A no hace nada y su latido (cada minuto) la lleva a ingresar con el
  // motivo. Se espera al latido en vez de navegar: navegar justo cuando llega el latido (los dos rondan el minuto)
  // borra la cookie a media carga y la página llega a ingresar sin el motivo.
  await expect(a).toHaveURL(/\/ingresar\?motivo=SESION_REEMPLAZADA/, { timeout: 75_000 });
  await expect(a.getByText('Cerramos esta sesión porque entraste desde otro dispositivo.')).toBeVisible();
  // Y ya no puede volver a una página protegida.
  await a.goto('/historial');
  await expect(a).toHaveURL(/\/ingresar/);

  // B sigue dentro y el cliente recibió el aviso del acceso nuevo.
  await b.reload();
  await expect(b).toHaveURL(/\/catalogo$/);
  await esperarCorreo(cliente.correo, /^Nuevo inicio de sesión/, desde);

  await contextoA.close();
  await contextoB.close();
});
