import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LogoServicio } from './LogoServicio';

describe('LogoServicio', () => {
  it('siLaImagenFallaMuestraLasIniciales', () => {
    const { container } = render(
      <LogoServicio nombre="Telcel Amigo" url="https://gestopago.portalventas.net/sistema/images/gestopago/servicios/133.png" tamano={48} />,
    );
    const imagen = container.querySelector('img');
    expect(imagen).not.toBeNull();

    fireEvent.error(imagen as HTMLImageElement);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('TA')).toBeInTheDocument();
  });

  it('unaSolaPalabraUsaSusDosPrimerasLetras', () => {
    const { container } = render(<LogoServicio nombre="cfe" url="https://gestopago.portalventas.net/x.png" tamano={40} />);
    fireEvent.error(container.querySelector('img') as HTMLImageElement);
    expect(screen.getByText('CF')).toBeInTheDocument();
  });

  it('sinUrlMuestraLasInicialesSinPedirImagen', () => {
    const { container } = render(<LogoServicio nombre="Google Play" url={null} tamano={40} />);

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('GP')).toBeInTheDocument();
  });
});
