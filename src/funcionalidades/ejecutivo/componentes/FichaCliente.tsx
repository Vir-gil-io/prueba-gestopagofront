'use client';

import Link from 'next/link';
import { useId } from 'react';
import type { Cliente } from '@/compartido/contrato/clientes';
import { formatearFechaHora } from '@/compartido/formato/fechas';
import { formatearTelefono } from '@/compartido/formato/telefono';
import { ErrorApi } from '@/compartido/http/ErrorApi';
import { Aviso } from '@/compartido/ui/Aviso';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { EstadoError } from '@/compartido/ui/EstadoError';
import { EstadoVacio } from '@/compartido/ui/EstadoVacio';
import { useCliente } from '../hooks/useCliente';
import { CuentasCliente } from './CuentasCliente';
import { Estatus } from './Estatus';
import { nombreCompleto } from './formato';
import { EstatusCliente } from './EstatusCliente';
import { ReinicioSegundoFactor } from './ReinicioSegundoFactor';
import estilos from './Ejecutivo.module.css';
import { Correo } from '@/compartido/ui/Correo';

function Ficha({ cliente }: { cliente: Cliente }) {
  const idCuentas = useId();
  const idSegundoFactor = useId();
  const idEstatus = useId();
  const nombre = nombreCompleto(cliente);
  const { datosPersonales, contacto } = cliente;
  return (
    <>
      <header className={estilos.cabeceraFicha}>
        <h1 className={estilos.titulo}>{nombre}</h1>
        <Estatus texto={cliente.activo ? 'Activo' : 'Dado de baja'} activo={cliente.activo} />
      </header>
      {!cliente.activo && (
        <Aviso tono="info">Este cliente está dado de baja: sus cuentas están inactivas y no se les puede abonar.</Aviso>
      )}
      <dl className={estilos.datosCliente}>
        <div>
          <dt>CURP</dt>
          <dd className={estilos.datos}>{datosPersonales.curp}</dd>
        </div>
        <div>
          <dt>RFC</dt>
          <dd className={estilos.datos}>{datosPersonales.rfc}</dd>
        </div>
        <div>
          <dt>Correo</dt>
          <dd className={estilos.correo}>
            <Correo valor={contacto.correo} />
          </dd>
        </div>
        <div>
          <dt>Teléfono móvil</dt>
          <dd className={estilos.datos}>{formatearTelefono(contacto.telefonoMovil)}</dd>
        </div>
        <div>
          <dt>Cliente desde</dt>
          <dd>{formatearFechaHora(cliente.fechaRegistro)}</dd>
        </div>
        {!cliente.activo && cliente.fechaBaja && (
          <div>
            <dt>Fecha de baja</dt>
            <dd>{formatearFechaHora(cliente.fechaBaja)}</dd>
          </div>
        )}
      </dl>
      <section className={estilos.seccion} aria-labelledby={idCuentas}>
        <h2 id={idCuentas} className={estilos.tituloSeccion}>
          Cuentas
        </h2>
        <CuentasCliente clienteId={cliente.id} nombreCliente={nombre} />
      </section>
      <section className={estilos.seccion} aria-labelledby={idSegundoFactor}>
        <h2 id={idSegundoFactor} className={estilos.tituloSeccion}>
          Segundo factor
        </h2>
        <ReinicioSegundoFactor clienteId={cliente.id} nombre={nombre} />
      </section>
      <section className={estilos.seccion} aria-labelledby={idEstatus}>
        <h2 id={idEstatus} className={estilos.tituloSeccion}>
          Baja y reactivación
        </h2>
        <EstatusCliente clienteId={cliente.id} nombre={nombre} activo={cliente.activo} />
      </section>
    </>
  );
}

/** /ejecutivo/clientes/[id]: datos del cliente, sus cuentas con movimientos y abono, el reinicio del 2FA, la baja y la reactivación. */
export function FichaCliente({ idCliente }: { idCliente: number }) {
  const consulta = useCliente(idCliente);

  let contenido;
  if (consulta.isPending) {
    contenido = <Esqueleto lineas={6} />;
  } else if (consulta.isError) {
    const mensaje =
      consulta.error instanceof ErrorApi ? consulta.error.message : 'No pudimos cargar al cliente. Inténtalo de nuevo.';
    contenido = <EstadoError mensaje={mensaje} onReintentar={() => void consulta.refetch()} />;
  } else if (!consulta.data) {
    contenido = (
      <EstadoVacio titulo="No encontramos este cliente." descripcion="Puede que el enlace esté incompleto. Búscalo en la lista." />
    );
  } else {
    contenido = <Ficha cliente={consulta.data} />;
  }

  return (
    <div className={`${estilos.hoja} ${estilos.hojaFicha}`}>
      <Link className={estilos.volver} href="/ejecutivo/clientes">
        Volver a clientes
      </Link>
      {contenido}
    </div>
  );
}
