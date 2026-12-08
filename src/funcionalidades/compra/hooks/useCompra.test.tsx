import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claveVigente, marcarEnCurso } from '@/compartido/idempotencia';
import { navegarFuera, reiniciarSalida } from '@/compartido/navegacion';
import { exito, fallo, simularBff } from '../../../../pruebas/bff';
import { cuenta, pagina, TELCEL } from '../../../../pruebas/catalogo';
import { crearEnvoltorio } from '../../../../pruebas/consultas';
import { pago, seleccion } from '../../../../pruebas/pagos';
import { guardarSeleccion, leerSeleccion } from '../../catalogo/seleccion';
import { CLAVE_HISTORIAL } from '../../historial/hooks/useHistorial';
import { ResumenCompra } from '../componentes/ResumenCompra';
import { leerResultado } from '../resultado';
import { firmaCompra } from './useCompra';

const enrutador = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn(), prefetch: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => enrutador }));

type Rutas = Parameters<typeof simularBff>[0];

function simular(rutas: Rutas = {}) {
  return simularBff({
    '/api/cuentas/consulta': () => exito(pagina([cuenta()])),
    '/api/productos/detalle': () => exito(TELCEL),
    '/api/pagos': () => exito(pago(), 201),
    '/api/pagos/consulta': () => exito(pagina([])),
    ...rutas,
  });
}

async function pintar(opciones: { avanzarTiempo?: (ms: number) => void } = {}) {
  if (!leerSeleccion()) {
    guardarSeleccion(seleccion());
  }
  const { Envoltorio, cliente } = crearEnvoltorio();
  render(<ResumenCompra />, { wrapper: Envoltorio });
  const usuario = userEvent.setup(opciones.avanzarTiempo ? { advanceTimers: opciones.avanzarTiempo } : {});
  return { usuario, cliente };
}

async function botonPagarListo(nombre = 'Pagar $50.00') {
  const boton = await screen.findByRole('button', { name: nombre });
  await waitFor(() => expect(boton).toBeEnabled());
  return boton;
}

function enEspera<T>() {
  let liberar: (valor: T) => void = () => undefined;
  const promesa = new Promise<T>((resolver) => {
    liberar = resolver;
  });
  return { promesa, liberar };
}

const esperar = (ms: number) => new Promise((resolver) => setTimeout(resolver, ms));

beforeEach(() => {
  sessionStorage.clear();
  reiniciarSalida();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('useCompra en la confirmación', () => {
  it('dobleClicEnviaUnSoloPago', async () => {
    const respuesta = enEspera<void>();
    const bff = simular({
      '/api/pagos': async () => {
        await respuesta.promesa;
        return exito(pago(), 201);
      },
    });
    const { usuario } = await pintar();
    const boton = await botonPagarListo();

    await usuario.dblClick(boton);
    await usuario.click(boton);
    respuesta.liberar();

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    expect(bff.llamadasA('/api/pagos')).toHaveLength(1);
    expect(bff.llamadasA('/api/pagos')[0]?.cuerpo).toMatchObject({
      numeroCuenta: '1234564821',
      idServicio: 133,
      idProducto: 2,
      telefono: '5512345678',
      monto: 50,
      claveIdempotencia: expect.stringMatching(/^[A-Za-z0-9-]{8,64}$/),
    });
    expect(leerResultado()).toMatchObject({ estado: 'aplicada', pago: { id: 41 } });
    // Con resultado final la clave se descarta: la siguiente compra, aunque sea idéntica, es otra operación.
    expect(sessionStorage.getItem('ventanilla:idempotencia:compra')).toBeNull();
  });

  it('unaCompraAplicadaRefrescaElHistorial', async () => {
    simular();
    const { usuario, cliente } = await pintar();
    const clave = [...CLAVE_HISTORIAL, 'lista', 0];
    cliente.setQueryData(clave, pagina([]));

    await usuario.click(await botonPagarListo());

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    expect(cliente.getQueryState(clave)?.isInvalidated).toBe(true);
  });

  it('recargarDuranteElEnvioVerificaAntesDeReenviar', async () => {
    const { clave } = claveVigente('compra', firmaCompra(seleccion(), '1234564821'));
    marcarEnCurso('compra');
    const bff = simular({ '/api/pagos/consulta': () => exito(pagina([pago()])) });

    await pintar();

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    expect(bff.llamadasA('/api/pagos/consulta')[0]?.cuerpo).toMatchObject({ claveIdempotencia: clave });
    expect(bff.llamadasA('/api/pagos')).toHaveLength(0);
  });

  it('unaCompraIgualMinutosDespuesNoRetomaLaAnterior', async () => {
    // Salió a media compra con la navegación de la app (no hubo recarga) y volvió a comprar lo mismo más tarde.
    const haceSeisMinutos = Date.now() - 6 * 60_000;
    claveVigente('compra', firmaCompra(seleccion(), '1234564821'), undefined, haceSeisMinutos);
    marcarEnCurso('compra', undefined, haceSeisMinutos);
    const bff = simular({ '/api/pagos/consulta': () => exito(pagina([pago()])) });

    await pintar();

    await botonPagarListo();
    expect(screen.queryByText(/Tenías un pago en proceso/)).not.toBeInTheDocument();
    expect(bff.llamadasA('/api/pagos/consulta')).toHaveLength(0);
    expect(enrutador.replace).not.toHaveBeenCalled();
  });

  it('siLaPrimeraRevisionNoEncuentraElPagoRevisaOtraVezAntesDeOfrecerReintentar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let consultas = 0;
    const bff = simular({
      '/api/pagos': () => fallo(504, 'BFF_TIEMPO_AGOTADO', 'El servidor tardó demasiado en responder.'),
      '/api/pagos/consulta': () => {
        consultas += 1;
        return exito(pagina(consultas === 1 ? [] : [pago()]));
      },
    });
    const { usuario } = await pintar({ avanzarTiempo: vi.advanceTimersByTime });
    await usuario.click(await botonPagarListo());

    expect(await screen.findByText('Aún no encontramos el pago. Lo revisamos de nuevo en unos segundos.')).toBeInTheDocument();
    expect(screen.queryByText(/No se realizó el cargo/)).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    expect(bff.llamadasA('/api/pagos/consulta')).toHaveLength(2);
    expect(bff.llamadasA('/api/pagos')).toHaveLength(1);
    expect(leerResultado()?.estado).toBe('aplicada');
  });

  it('trasUnTiempoAgotadoConsultaPorLaClaveYMuestraElResultado', async () => {
    const consulta = enEspera<void>();
    const bff = simular({
      '/api/pagos': () => fallo(504, 'BFF_TIEMPO_AGOTADO', 'El servidor tardó demasiado en responder.'),
      '/api/pagos/consulta': async () => {
        await consulta.promesa;
        return exito(pagina([pago()]));
      },
    });
    const { usuario } = await pintar();

    await usuario.click(await botonPagarListo());

    expect(
      await screen.findByText('El proveedor tardó demasiado en responder. Estamos revisando si tu pago se registró.'),
    ).toBeInTheDocument();
    consulta.liberar();
    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    const claveEnviada = bff.llamadasA('/api/pagos')[0]?.cuerpo?.claveIdempotencia;
    expect(bff.llamadasA('/api/pagos/consulta')[0]?.cuerpo).toMatchObject({ claveIdempotencia: claveEnviada });
    expect(bff.llamadasA('/api/pagos')).toHaveLength(1);
    expect(leerResultado()?.estado).toBe('aplicada');
  });

  it('sinRegistroDelPagoReintentaConLaMismaClave', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let intentos = 0;
    const bff = simular({
      '/api/pagos': () => {
        intentos += 1;
        return intentos === 1 ? fallo(504, 'BFF_TIEMPO_AGOTADO', 'El servidor tardó demasiado en responder.') : exito(pago(), 201);
      },
    });
    const { usuario } = await pintar({ avanzarTiempo: vi.advanceTimersByTime });
    await usuario.click(await botonPagarListo());
    // Dos consultas sin registro, separadas por la espera de la segunda revisión.
    await screen.findByText('Aún no encontramos el pago. Lo revisamos de nuevo en unos segundos.');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });

    expect(await screen.findByText('No se realizó el cargo. Puedes intentarlo de nuevo.')).toBeInTheDocument();
    expect(bff.llamadasA('/api/pagos/consulta')).toHaveLength(2);
    await usuario.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    const [primera, segunda] = bff.llamadasA('/api/pagos');
    expect(segunda?.cuerpo?.claveIdempotencia).toBe(primera?.cuerpo?.claveIdempotencia);
  });

  it('sinRedEsperaAQueVuelvaParaVerificar', async () => {
    const enLinea = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const bff = simular({
      '/api/pagos': () => {
        enLinea.mockReturnValue(false);
        throw new TypeError('Failed to fetch');
      },
      '/api/pagos/consulta': () => exito(pagina([pago()])),
    });
    const { usuario } = await pintar();
    await usuario.click(await botonPagarListo());

    expect(
      await screen.findByText('Se interrumpió la conexión. Estamos revisando si tu pago se registró.'),
    ).toBeInTheDocument();
    await esperar(50);
    expect(bff.llamadasA('/api/pagos/consulta')).toHaveLength(0);

    enLinea.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    expect(bff.llamadasA('/api/pagos/consulta')).toHaveLength(1);
    expect(bff.llamadasA('/api/pagos')).toHaveLength(1);
  });

  it('verificacionQueFallaNoReenviaYPermiteRevisarDeNuevo', async () => {
    let consultas = 0;
    const bff = simular({
      '/api/pagos': () => fallo(504, 'BFF_TIEMPO_AGOTADO', 'El servidor tardó demasiado en responder.'),
      '/api/pagos/consulta': () => {
        consultas += 1;
        return consultas <= 3 ? fallo(500, 'ERROR_INTERNO', 'Error interno.') : exito(pagina([pago()]));
      },
    });
    const { usuario } = await pintar();
    await usuario.click(await botonPagarListo());

    expect(
      await screen.findByText(
        'No pudimos confirmar el estado de tu pago. No lo intentes de nuevo todavía: revisa tu historial en unos minutos.',
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Pagar/ })).not.toBeInTheDocument();

    await usuario.click(screen.getByRole('button', { name: 'Revisar de nuevo' }));

    await waitFor(() => expect(enrutador.replace).toHaveBeenCalledWith('/compra/resultado'));
    expect(bff.llamadasA('/api/pagos')).toHaveLength(1);
  }, 10_000);

  it('elPrecioQueCambioSeAvisaAntesDePagar', async () => {
    const bff = simular({
      '/api/productos/detalle': () =>
        exito({
          ...TELCEL,
          productos: TELCEL.productos.map((producto) => (producto.idProducto === 2 ? { ...producto, precio: 55 } : producto)),
        }),
    });
    const { usuario } = await pintar();

    expect(await screen.findByText('El precio cambió: ahora es $55.00.')).toBeInTheDocument();
    await usuario.click(await botonPagarListo('Pagar $55.00'));

    await waitFor(() => expect(bff.llamadasA('/api/pagos')).toHaveLength(1));
    expect(bff.llamadasA('/api/pagos')[0]?.cuerpo).toMatchObject({ monto: 55 });
  });

  it('saldoInsuficienteDeshabilitaPagar', async () => {
    simular({ '/api/cuentas/consulta': () => exito(pagina([cuenta({ saldo: 30 })])) });
    await pintar();

    expect(await screen.findByText('Tu saldo no alcanza para esta compra.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Pagar $50.00' })).toBeDisabled();
  });

  it('despuesDeDiezSegundosAvisaQuePuedeTardar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const respuesta = enEspera<void>();
    simular({
      '/api/pagos': async () => {
        await respuesta.promesa;
        return exito(pago(), 201);
      },
    });
    const { usuario } = await pintar({ avanzarTiempo: vi.advanceTimersByTime });
    await usuario.click(await botonPagarListo());

    expect(await screen.findByText('Procesando con el proveedor…')).toBeInTheDocument();
    expect(screen.queryByText('Esto puede tardar hasta un minuto. No cierres esta ventana.')).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(screen.getByText('Esto puede tardar hasta un minuto. No cierres esta ventana.')).toBeInTheDocument();
    respuesta.liberar();
  });

  it('salirMientrasSeProcesaPideConfirmacion', async () => {
    const respuesta = enEspera<void>();
    simular({
      '/api/pagos': async () => {
        await respuesta.promesa;
        return exito(pago(), 201);
      },
    });
    const { usuario } = await pintar();
    const antes = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(antes);
    expect(antes.defaultPrevented).toBe(false);

    await usuario.click(await botonPagarListo());
    const durante = new Event('beforeunload', { cancelable: true });
    // En jsdom, returnValue de un Event común no guarda lo que se le asigna; el de BeforeUnloadEvent sí.
    Object.defineProperty(durante, 'returnValue', { value: undefined, writable: true });
    window.dispatchEvent(durante);

    expect(durante.defaultPrevented).toBe(true);
    // Chrome y Edge anteriores a la 119 solo preguntan si returnValue tiene un valor.
    expect(durante.returnValue).toBe(true);
    respuesta.liberar();
  });

  it('unaSalidaForzadaPorLaSesionNoPideConfirmacion', async () => {
    // Un 401 al pagar (sesión vencida o reemplazada) lleva a /ingresar: el navegador no debe preguntar "¿Salir?".
    const respuesta = enEspera<void>();
    simular({
      '/api/pagos': async () => {
        await respuesta.promesa;
        return exito(pago(), 201);
      },
    });
    const { usuario } = await pintar();
    await usuario.click(await botonPagarListo());

    navegarFuera('#ingresar');
    const salida = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(salida);

    expect(salida.defaultPrevented).toBe(false);
    respuesta.liberar();
  });

  it('unRechazoDeNegocioExplicaElMotivoYNoPermiteReintentar', async () => {
    simular({
      '/api/pagos': () => fallo(422, 'SALDO_INSUFICIENTE', 'El saldo de la cuenta no alcanza para este pago.'),
    });
    const { usuario } = await pintar();
    await usuario.click(await botonPagarListo());

    expect(await screen.findByText('El saldo de la cuenta no alcanza para este pago.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Intentar de nuevo' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al catálogo' })).toHaveAttribute('href', '/catalogo');
    expect(enrutador.replace).not.toHaveBeenCalled();
  });
});
