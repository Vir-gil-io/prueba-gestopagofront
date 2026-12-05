'use client';

import { enmascararFinal } from '@/compartido/formato/enmascarar';
import { Monto } from '@/compartido/ui/Monto';
import { useCuentaPrincipal } from '@/funcionalidades/cuentas/hooks/useCuentaPrincipal';
import estilos from './Catalogo.module.css';

/** Talón de la hoja del catálogo: saldo disponible y cuenta enmascarada, separados por una perforación. */
export function EncabezadoSaldo() {
  const cuenta = useCuentaPrincipal();

  let contenido;
  if (cuenta.isPending) {
    contenido = (
      <p className={estilos.saldoCargando} role="status">
        Consultando tu saldo…
      </p>
    );
  } else if (cuenta.isError) {
    contenido = (
      <p className={estilos.saldoAviso}>
        No pudimos consultar tu saldo.{' '}
        <button type="button" className={estilos.enlaceBoton} onClick={() => void cuenta.refetch()}>
          Reintentar
        </button>
      </p>
    );
  } else if (cuenta.data === null) {
    contenido = <p className={estilos.saldoAviso}>Tu cuenta no está activa. Comunícate con tu ejecutivo.</p>;
  } else {
    contenido = (
      <>
        <div className={estilos.saldo}>
          <p className={estilos.saldoEtiqueta}>Saldo disponible</p>
          <Monto valor={cuenta.data.saldo} tamano="grande" />
        </div>
        <p className={estilos.cuenta}>{`Cuenta ${enmascararFinal(cuenta.data.numeroCuenta)}`}</p>
      </>
    );
  }

  return (
    <section className={estilos.talon} aria-label="Tu cuenta">
      {contenido}
    </section>
  );
}
