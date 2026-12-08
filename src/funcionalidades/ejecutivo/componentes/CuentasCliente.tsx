'use client';

import { useId } from 'react';
import type { Cuenta } from '@/compartido/contrato/cuentas';
import { formatearMonto } from '@/compartido/formato/montos';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { useCuentasDeCliente } from '../hooks/useCuentasDeCliente';
import { Estatus } from './Estatus';
import { FormularioAbono } from './FormularioAbono';
import { NOMBRE_ESTATUS_CUENTA } from './formato';
import { MovimientosCuenta } from './MovimientosCuenta';
import estilos from './Ejecutivo.module.css';

function CuentaCliente({ cuenta, nombreCliente }: { cuenta: Cuenta; nombreCliente: string }) {
  const idTitulo = useId();
  const activa = cuenta.estatus === 'ACTIVA';
  return (
    <section className={estilos.cuenta} aria-labelledby={idTitulo}>
      <header className={estilos.cabeceraCuenta}>
        <h3 id={idTitulo} className={estilos.tituloCuenta}>
          Cuenta <span className={estilos.datos}>{cuenta.numeroCuenta}</span>
        </h3>
        <Estatus texto={NOMBRE_ESTATUS_CUENTA[cuenta.estatus]} activo={activa} />
        <p className={estilos.saldo}>
          <span className={estilos.etiquetaSaldo}>Saldo</span>
          <strong data-saldo="">{formatearMonto(cuenta.saldo)}</strong>
        </p>
      </header>
      <MovimientosCuenta numeroCuenta={cuenta.numeroCuenta} />
      {activa ? (
        <FormularioAbono cuenta={cuenta} nombreCliente={nombreCliente} />
      ) : (
        <Aviso tono="info">
          Esta cuenta está {NOMBRE_ESTATUS_CUENTA[cuenta.estatus].toLowerCase()}; no se le puede abonar.
        </Aviso>
      )}
    </section>
  );
}

/** Las cuentas del cliente con su saldo, sus movimientos recientes y el abono (solo en cuentas ACTIVA). */
export function CuentasCliente({ clienteId, nombreCliente }: { clienteId: number; nombreCliente: string }) {
  const consulta = useCuentasDeCliente(clienteId);

  if (consulta.isPending) {
    return <Esqueleto lineas={4} />;
  }
  if (consulta.isError) {
    const mensaje =
      consulta.error instanceof ErrorApi ? consulta.error.message : 'No pudimos cargar las cuentas. Inténtalo de nuevo.';
    return <EstadoError mensaje={mensaje} onReintentar={() => void consulta.refetch()} />;
  }
  if (consulta.data.length === 0) {
    return <p className={estilos.nota}>Este cliente aún no tiene cuentas.</p>;
  }
  return (
    <div className={estilos.cuentas}>
      {consulta.data.map((cuenta) => (
        <CuentaCliente key={cuenta.id} cuenta={cuenta} nombreCliente={nombreCliente} />
      ))}
    </div>
  );
}
