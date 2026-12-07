import Link from 'next/link';
import type { Ref } from 'react';
import type { Cliente } from '@/compartido/contrato/clientes';
import { Estatus } from './Estatus';
import { nombreCompleto } from './formato';
import estilos from './Ejecutivo.module.css';
import { Correo } from '@/compartido/ui/Correo';

/** En pantallas angostas cada renglón se apila: la etiqueta de cada dato sale de data-etiqueta. */
export function TablaClientes({
  clientes,
  ocupada,
  referencia,
}: {
  clientes: Cliente[];
  ocupada: boolean;
  referencia: Ref<HTMLTableElement>;
}) {
  return (
    <table ref={referencia} tabIndex={-1} className={`${estilos.tabla} ${estilos.apilable}`} aria-busy={ocupada}>
      <caption className="solo-lectores">Clientes</caption>
      <thead>
        <tr>
          <th scope="col">Nombre</th>
          <th scope="col">CURP</th>
          <th scope="col">Correo</th>
          <th scope="col">Estatus</th>
          <th scope="col">
            <span className="solo-lectores">Ficha</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {clientes.map((cliente) => {
          const nombre = nombreCompleto(cliente);
          return (
            <tr key={cliente.id}>
              <th scope="row" className={estilos.nombreFila}>
                {nombre}
              </th>
              <td data-etiqueta="CURP" className={estilos.datos}>
                {cliente.datosPersonales.curp}
              </td>
              <td data-etiqueta="Correo" className={estilos.correo}>
                <Correo valor={cliente.contacto.correo} />
              </td>
              <td data-etiqueta="Estatus">
                <Estatus texto={cliente.activo ? 'Activo' : 'Dado de baja'} activo={cliente.activo} />
              </td>
              <td className={estilos.celdaAccion}>
                <Link className={estilos.ver} href={`/ejecutivo/clientes/${cliente.id}`} prefetch={false}>
                  Ver<span className="solo-lectores"> a {nombre}</span>
                </Link>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
