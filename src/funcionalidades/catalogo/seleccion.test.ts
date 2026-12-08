import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { borrarSeleccion, guardarSeleccion, leerSeleccion, type SeleccionCompra } from './seleccion';

const SELECCION: SeleccionCompra = {
  idServicio: 133,
  servicio: 'Telcel',
  urlLogo: 'https://gestopago.portalventas.net/sistema/images/gestopago/servicios/133.png',
  idProducto: 2,
  producto: 'Telcel $50',
  tipoFront: 1,
  datoPago: 'TELEFONO',
  monto: 50,
  comision: 0,
  total: 50,
  referencia: null,
  telefono: '5512345678',
};

/** sessionStorage mínimo: el proyecto "servidor" corre en Node, sin DOM. */
function almacenEnMemoria(): Storage {
  const datos = new Map<string, string>();
  return {
    get length() {
      return datos.size;
    },
    clear: () => datos.clear(),
    getItem: (clave) => datos.get(clave) ?? null,
    key: (indice) => [...datos.keys()][indice] ?? null,
    removeItem: (clave) => {
      datos.delete(clave);
    },
    setItem: (clave, valor) => {
      datos.set(clave, valor);
    },
  };
}

let almacen: Storage;

beforeEach(() => {
  almacen = almacenEnMemoria();
  vi.stubGlobal('sessionStorage', almacen);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('seleccion', () => {
  it('guardaYLeeLaSeleccion', () => {
    guardarSeleccion(SELECCION);

    expect(leerSeleccion()).toEqual(SELECCION);
  });

  it('borrarSeleccionLaQuita', () => {
    guardarSeleccion(SELECCION);
    borrarSeleccion();

    expect(leerSeleccion()).toBeNull();
  });

  it('datosAlteradosSeDescartan', () => {
    almacen.setItem('ventanilla:seleccion', JSON.stringify({ ...SELECCION, total: 'mucho' }));
    expect(leerSeleccion()).toBeNull();

    almacen.setItem('ventanilla:seleccion', '{no es json');
    expect(leerSeleccion()).toBeNull();
  });

  it('sinAlmacenamientoNoFalla', () => {
    vi.stubGlobal('sessionStorage', undefined);

    expect(() => guardarSeleccion(SELECCION)).not.toThrow();
    expect(leerSeleccion()).toBeNull();
  });
});
