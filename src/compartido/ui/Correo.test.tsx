import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Correo } from './Correo';

describe('Correo', () => {
  it('ofreceElCorteAntesDeLaArrobaSinCambiarElTexto', () => {
    const { container } = render(
      <p>
        <Correo valor="maria.fernanda@empresa.com.mx" />
      </p>,
    );

    expect(container.textContent).toBe('maria.fernanda@empresa.com.mx');
    const corte = container.querySelector('wbr');
    expect(corte).not.toBeNull();
    expect(corte?.nextSibling?.textContent).toBe('@empresa.com.mx');
  });

  it('sinArrobaMuestraElTextoTalCual', () => {
    const { container } = render(
      <p>
        <Correo valor="sin-arroba" />
      </p>,
    );

    expect(container.textContent).toBe('sin-arroba');
    expect(container.querySelector('wbr')).toBeNull();
  });
});
