import type { Page } from '@playwright/test';
import { expect, test } from './soporte/prueba';
import { correoUnico, identidadAleatoria, nombreAleatorio, passwordClientes, telefonoAleatorio } from './soporte/datos';

function requisito(page: Page, texto: string) {
  return page.getByRole('list', { name: 'Tu contraseña necesita' }).getByRole('listitem').filter({ hasText: texto });
}

async function siguiente(page: Page, titulo: string) {
  await page.getByRole('button', { name: 'Siguiente' }).click();
  await expect(page.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
}

test('registroConValidacionEnVivo', async ({ page }) => {
  const identidad = identidadAleatoria();
  const nombres = nombreAleatorio();
  const correo = correoUnico('registro');
  const contrasena = passwordClientes();
  await page.goto('/registro');
  await expect(page.getByRole('heading', { level: 2, name: 'Identidad' })).toBeVisible();

  // Identidad: la CURP se compara en vivo con la fecha y el sexo.
  await page.getByLabel('Nombre', { exact: true }).fill(nombres.nombre);
  await page.getByLabel('Apellido paterno').fill(nombres.apellidoPaterno);
  await page.getByLabel('Apellido materno').fill(nombres.apellidoMaterno);
  await page.getByLabel('Fecha de nacimiento').fill(identidad.fechaNacimiento);
  await page.getByRole('radio', { name: identidad.sexo === 'H' ? 'Mujer' : 'Hombre' }).check();
  const curp = page.getByLabel('CURP');
  await curp.fill(identidad.curp);
  await curp.blur();
  await expect(curp).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('radio', { name: identidad.sexo === 'H' ? 'Hombre' : 'Mujer' }).check();
  await expect(curp).not.toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('RFC').fill(identidad.rfc);
  await page.getByLabel('Estado civil').selectOption('SOLTERO');
  await siguiente(page, 'Contacto');

  await page.getByLabel('Correo', { exact: true }).fill(correo);
  await page.getByLabel('Teléfono celular').fill(telefonoAleatorio());
  await siguiente(page, 'Domicilio');

  // Domicilio: el CP se autocompleta con SEPOMEX; si el catálogo no está cargado, se captura a mano.
  await page.getByLabel('Código postal').fill('03940');
  // El aviso del CP (no la descripción del paso, que también menciona las colonias).
  const estadoCp = page.getByText(/: \d+ colonias?\.$|captura los datos a mano\.$/);
  await expect(estadoCp).toBeVisible();
  if (/a mano/.test((await estadoCp.textContent()) ?? '')) {
    const estado = page.getByLabel('Estado', { exact: true });
    if ((await estado.evaluate((elemento) => elemento.tagName)) === 'SELECT') {
      await estado.selectOption({ label: 'Ciudad de México' });
    } else {
      await estado.fill('Ciudad de México');
    }
    await page.getByLabel('Municipio o alcaldía').fill('Benito Juárez');
    await page.getByLabel('Colonia').fill('Crédito Constructor');
  } else {
    await expect(page.getByLabel('Municipio o alcaldía')).not.toHaveValue('');
    const colonia = page.getByLabel('Colonia');
    if ((await colonia.inputValue()) === '') {
      await colonia.selectOption({ index: 1 });
    }
  }
  await page.getByLabel('Calle').fill('Avenida Insurgentes Sur');
  await page.getByLabel('Número exterior').fill('1602');
  await siguiente(page, 'Trabajo');

  await page.getByLabel('Ocupación').fill('Diseñadora');
  await page.getByLabel('Empresa').fill('Taller de Pruebas');
  await page.getByLabel('Ingreso mensual').fill('28500');
  await siguiente(page, 'Contraseña');

  // La lista de requisitos cambia mientras se escribe.
  const password = page.getByRole('textbox', { name: 'Contraseña', exact: true });
  await expect(requisito(page, 'Al menos 8 caracteres')).toContainText('pendiente');
  await password.fill('segura');
  await expect(requisito(page, 'Una letra minúscula')).toContainText('cumplido');
  await expect(requisito(page, 'Una letra mayúscula')).toContainText('pendiente');
  await password.fill(contrasena);
  for (const texto of ['Al menos 8 caracteres', 'Una letra mayúscula', 'Un número', 'Un carácter especial']) {
    await expect(requisito(page, texto)).toContainText('cumplido');
  }
  await page.getByLabel('Confirma tu contraseña').fill(contrasena);

  await page.getByRole('button', { name: 'Crear mi cuenta' }).click();
  await expect(page).toHaveURL(/\/ingresar/);
  await expect(page.getByText('Tu cuenta quedó lista')).toBeVisible();
});
