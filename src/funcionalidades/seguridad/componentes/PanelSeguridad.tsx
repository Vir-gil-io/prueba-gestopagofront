import { AppAutenticadora } from './AppAutenticadora';
import { CambioContrasena } from './CambioContrasena';
import { SesionActual } from './SesionActual';
import estilos from './Seguridad.module.css';

/** /seguridad, para ambos roles: la sesión abierta, la contraseña y el segundo factor. */
export function PanelSeguridad() {
  return (
    <div className={estilos.hoja}>
      <h1 className={estilos.titulo}>Seguridad</h1>
      <p className={estilos.bajada}>Tu sesión, tu contraseña y la app autenticadora.</p>
      <SesionActual />
      <CambioContrasena />
      <AppAutenticadora />
    </div>
  );
}
