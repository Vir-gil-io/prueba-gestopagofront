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

  // La sesión de A la invalidó el servidor: al navegar termina en ingresar con el motivo.
  await a.goto('/historial');
  await expect(a).toHaveURL(/\/ingresar/);
  await expect(a.getByText('Cerramos esta sesión porque entraste desde otro dispositivo.')).toBeVisible();

  // B sigue dentro y el cliente recibió el aviso del acceso nuevo.
  await b.reload();
  await expect(b).toHaveURL(/\/catalogo$/);
  await esperarCorreo(cliente.correo, /^Nuevo inicio de sesión/, desde);

  await contextoA.close();
  await contextoB.close();
});
