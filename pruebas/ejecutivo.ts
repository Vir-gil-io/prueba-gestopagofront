import type { Cliente } from '@/compartido/contrato/clientes';
import type { Pagina } from '@/compartido/contrato/comun';
import type { Cuenta, Movimiento } from '@/compartido/contrato/cuentas';

/** Cliente coherente con DatosPrueba del backend: CURP con dígito verificador y RFC de la misma fecha. */
export function cliente(cambios: Partial<Cliente> = {}): Cliente {
  return {
    id: 7,
    datosPersonales: {
      nombre: 'JUAN',
      segundoNombre: null,
      apellidoPaterno: 'PEREZ',
      apellidoMaterno: 'LOPEZ',
      fechaNacimiento: '1990-05-15',
      curp: 'PELJ900515HDFRPN07',
      rfc: 'PELJ900515AB1',
      sexo: 'H',
      nacionalidad: 'MEXICANA',
      estadoCivil: 'SOLTERO',
    },
    contacto: { correo: 'juan.perez@example.com', telefonoMovil: '5512345678', telefonoAlternativo: null },
    domicilio: null,
    informacionLaboral: null,
    activo: true,
    fechaRegistro: '2026-11-01T16:00:00Z',
    fechaBaja: null,
    ...cambios,
  };
}

export function cuenta(cambios: Partial<Cuenta> = {}): Cuenta {
  return {
    id: 3,
    numeroCuenta: '1234564821',
    clienteId: 7,
    saldo: 100,
    estatus: 'ACTIVA',
    fechaApertura: '2026-11-01T16:00:00Z',
    fechaActualizacion: null,
    ...cambios,
  };
}

export function movimiento(cambios: Partial<Movimiento> = {}): Movimiento {
  return {
    id: 90,
    numeroCuenta: '1234564821',
    tipo: 'ABONO',
    monto: 100,
    saldoResultante: 100,
    concepto: 'Depósito en ventanilla',
    pagoId: null,
    fecha: '2026-12-04T17:30:00Z',
    ...cambios,
  };
}

export function pagina<T>(contenido: T[], cambios: Partial<Pagina<T>> = {}): Pagina<T> {
  return { contenido, pagina: 0, tamanio: 20, totalElementos: contenido.length, totalPaginas: 1, ...cambios };
}
