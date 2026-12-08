import { describe, expect, it } from 'vitest';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { pago } from '../../../pruebas/pagos';
import { estadoDePago, transicion, type EstadoCompra } from './maquina';

const LISTA: EstadoCompra = { tipo: 'lista' };
const ENVIANDO: EstadoCompra = { tipo: 'enviando', desde: 1000 };

const error = (status: number, tipo: string, mensaje = 'Mensaje del servidor.') =>
  ({ tipo: 'ERROR', error: new ErrorApi(status, tipo, mensaje) }) as const;

describe('máquina de la compra', () => {
  it('pagarDesdeListaPasaAEnviando', () => {
    expect(transicion(LISTA, { tipo: 'PAGAR', ahora: 1000 })).toEqual({ tipo: 'enviando', desde: 1000 });
  });

  it('unSegundoPagarMientrasSeEnviaSeIgnora', () => {
    const estado = transicion(ENVIANDO, { tipo: 'PAGAR', ahora: 1200 });

    expect(estado).toBe(ENVIANDO);
    for (const otro of [
      { tipo: 'verificando', causa: 'TIEMPO_AGOTADO' },
      { tipo: 'sin_confirmar' },
      { tipo: 'aplicada', pago: pago() },
    ] as EstadoCompra[]) {
      expect(transicion(otro, { tipo: 'PAGAR', ahora: 1300 })).toBe(otro);
    }
  });

  it('aplicadoTerminaEnAplicada', () => {
    const aplicado = pago();

    expect(transicion(ENVIANDO, { tipo: 'RESPUESTA', pago: aplicado })).toEqual({ tipo: 'aplicada', pago: aplicado });
  });

  it('pendienteOEnVerificacionTerminaEnPendiente', () => {
    for (const estatus of ['PENDIENTE', 'EN_VERIFICACION', 'CONCILIACION_MANUAL'] as const) {
      const enCurso = pago({ estatus, numeroAutorizacion: null });

      expect(transicion(ENVIANDO, { tipo: 'RESPUESTA', pago: enCurso })).toEqual({ tipo: 'pendiente', pago: enCurso });
    }
  });

  it('rechazoDelProveedorTerminaEnRechazadaConSuMensaje', () => {
    const mensaje = 'El proveedor rechazó el pago; el monto se reintegró a la cuenta (folio 41).';

    expect(transicion(ENVIANDO, error(422, 'PAGO_RECHAZADO', mensaje))).toEqual({ tipo: 'rechazada', mensaje, pago: null });

    const rechazado = pago({ estatus: 'RECHAZADO', numeroAutorizacion: null });
    const porRespuesta = transicion(ENVIANDO, { tipo: 'RESPUESTA', pago: rechazado });
    expect(porRespuesta).toMatchObject({ tipo: 'rechazada', pago: rechazado });
    expect(porRespuesta.tipo === 'rechazada' && porRespuesta.mensaje).toContain('reintegr');
  });

  it('pagoNoProcesadoTerminaEnRechazadaSinCargo', () => {
    const mensaje = 'No fue posible procesar el pago con el proveedor; no se realizó ningún cargo.';

    expect(transicion(ENVIANDO, error(502, 'PAGO_NO_PROCESADO', mensaje))).toEqual({ tipo: 'rechazada', mensaje, pago: null });
  });

  it('saldoInsuficienteNoSeEnviaYNoEsReintentable', () => {
    const mensaje = 'El saldo de la cuenta no alcanza para este pago.';

    expect(transicion(ENVIANDO, error(422, 'SALDO_INSUFICIENTE', mensaje))).toEqual({
      tipo: 'no_enviada',
      mensaje,
      reintentable: false,
    });
    for (const [status, tipo] of [
      [400, 'ERROR_VALIDACION'],
      [403, 'ACCESO_DENEGADO'],
      [404, 'SERVICIO_NO_ENCONTRADO'],
      [409, 'CLAVE_IDEMPOTENCIA_REUTILIZADA'],
      [503, 'PAGOS_NO_DISPONIBLES'],
    ] as const) {
      expect(transicion(ENVIANDO, error(status, tipo))).toMatchObject({ tipo: 'no_enviada', reintentable: false });
    }
  });

  it('tiempoAgotadoPasaAVerificando', () => {
    expect(transicion(ENVIANDO, error(504, 'BFF_TIEMPO_AGOTADO'))).toEqual({ tipo: 'verificando', causa: 'TIEMPO_AGOTADO' });
  });

  it('sinConexionPasaAVerificando', () => {
    expect(transicion(ENVIANDO, error(0, 'SIN_CONEXION'))).toEqual({ tipo: 'verificando', causa: 'SIN_CONEXION' });
    expect(transicion(ENVIANDO, error(502, 'BFF_SIN_CONEXION'))).toEqual({ tipo: 'verificando', causa: 'SIN_CONEXION' });
  });

  it('errorDelServidorPasaAVerificando', () => {
    expect(transicion(ENVIANDO, error(500, 'ERROR_INTERNO'))).toEqual({ tipo: 'verificando', causa: 'ERROR_SERVIDOR' });
    // Un 2xx que no se pudo leer pudo haber registrado el pago: también se verifica.
    expect(transicion(ENVIANDO, error(201, 'RESPUESTA_INVALIDA'))).toEqual({ tipo: 'verificando', causa: 'ERROR_SERVIDOR' });
  });

  it('unaSesionVencidaNoCambiaElEstado', () => {
    expect(transicion(ENVIANDO, error(401, 'SESION_EXPIRADA'))).toBe(ENVIANDO);
  });

  it('laPrimeraRevisionSinRegistroRevisaOtraVez', () => {
    // El envío original pudo quedar detrás de la consulta (Render despertando): aún no se afirma que no hubo cargo.
    const verificando: EstadoCompra = { tipo: 'verificando', causa: 'RECARGA' };

    expect(transicion(verificando, { tipo: 'VERIFICADO', pago: null })).toEqual({
      tipo: 'verificando',
      causa: 'RECARGA',
      segundaRevision: true,
    });
  });

  it('verificacionSinRegistroPermiteReintentarConLaMismaClave', () => {
    const verificando: EstadoCompra = { tipo: 'verificando', causa: 'TIEMPO_AGOTADO', segundaRevision: true };

    const sinRegistro = transicion(verificando, { tipo: 'VERIFICADO', pago: null });

    expect(sinRegistro).toEqual({
      tipo: 'no_enviada',
      mensaje: 'No se realizó el cargo. Puedes intentarlo de nuevo.',
      reintentable: true,
    });
    expect(transicion(sinRegistro, { tipo: 'REINTENTAR', ahora: 5000 })).toEqual({ tipo: 'enviando', desde: 5000 });
    expect(transicion(verificando, { tipo: 'VERIFICADO', pago: pago() })).toEqual({ tipo: 'aplicada', pago: pago() });
  });

  it('verificacionFallidaNuncaReenviaElPago', () => {
    const verificando: EstadoCompra = { tipo: 'verificando', causa: 'SIN_CONEXION' };

    const sinConfirmar = transicion(verificando, { tipo: 'VERIFICACION_FALLIDA' });

    expect(sinConfirmar).toEqual({ tipo: 'sin_confirmar' });
    expect(transicion(sinConfirmar, { tipo: 'REINTENTAR', ahora: 5000 })).toEqual({
      tipo: 'verificando',
      causa: 'ERROR_SERVIDOR',
    });
    const noReintentable: EstadoCompra = { tipo: 'no_enviada', mensaje: 'Saldo insuficiente.', reintentable: false };
    expect(transicion(noReintentable, { tipo: 'REINTENTAR', ahora: 5000 })).toBe(noReintentable);
  });

  it('estadoDePagoTraduceElEstatus', () => {
    expect(estadoDePago(pago()).tipo).toBe('aplicada');
    expect(estadoDePago(pago({ estatus: 'EN_VERIFICACION' })).tipo).toBe('pendiente');
    expect(estadoDePago(pago({ estatus: 'RECHAZADO' })).tipo).toBe('rechazada');
  });
});
