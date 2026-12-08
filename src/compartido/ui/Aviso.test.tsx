import { render, screen } from '@testing-library/react';
import Link from 'next/link';
import { describe, expect, it } from 'vitest';
import { Aviso } from './Aviso';
import { EstadoError } from './EstadoError';
import { EstadoVacio } from './EstadoVacio';
import { Esqueleto } from './Esqueleto';
import { Monto } from './Monto';

describe('Aviso', () => {
  it('errorUsaRoleAlertYPuedeRecibirElFoco', () => {
    render(
      <Aviso tono="error" titulo="No pudimos completar el pago" enfocar>
        Revisa tu saldo.
      </Aviso>,
    );
    const alerta = screen.getByRole('alert');

    expect(alerta).toHaveTextContent('No pudimos completar el pago');
    expect(alerta).toHaveAttribute('tabindex', '-1');
    expect(alerta).toHaveFocus();
  });

  it('losDemasTonosUsanRoleStatus', () => {
    render(<Aviso tono="exito">Listo</Aviso>);
    expect(screen.getByRole('status')).toHaveTextContent('Listo');
  });
});

describe('estados', () => {
  it('vacioErrorEsqueletoYMonto', () => {
    let reintentos = 0;
    render(
      <>
        <EstadoVacio titulo="Aún no tienes compras" descripcion="Cuando pagues, aparecerá aquí." accion={<Link href="/catalogo">Ir al catálogo</Link>} />
        <EstadoError mensaje="No pudimos cargar" onReintentar={() => reintentos++} />
        <Esqueleto lineas={3} />
        <Monto valor={1500} />
      </>,
    );

    expect(screen.getByRole('heading', { name: 'Aún no tienes compras' })).toBeInTheDocument();
    screen.getByRole('button', { name: 'Reintentar' }).click();
    expect(reintentos).toBe(1);
    expect(screen.getByText('Cargando…')).toBeInTheDocument();
    expect(screen.getByText('$1,500.00')).toHaveAttribute('value', '1500');
  });
});
