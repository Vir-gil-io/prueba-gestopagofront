import { URL_SPRING } from './entorno';
import { correoUnico, passwordClientes, identidadAleatoria, nombreAleatorio, telefonoAleatorio, type Identidad } from './datos';

/**
 * Llamadas directas a Spring para preparar datos. Lo que se prueba (ingresar, comprar, abonar) pasa siempre por
 * la interfaz; aquí solo se crean clientes y se lee el catálogo.
 */
async function llamarSpring<T>(ruta: string, cuerpo: unknown): Promise<T> {
  const respuesta = await fetch(`${URL_SPRING}${ruta}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
  const json = (await respuesta.json().catch(() => null)) as { datos?: T; tipo?: string } | null;
  if (!respuesta.ok) {
    // Solo el estado y el tipo: nunca el cuerpo, que podría traer datos personales.
    throw new Error(`${ruta} respondió ${respuesta.status} ${json?.tipo ?? ''}`.trim());
  }
  return json?.datos as T;
}

export interface ClientePrueba extends Identidad {
  correo: string;
  password: string;
  nombre: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
}

/** Registra un cliente nuevo (con su cuenta y el saldo inicial de la corrida) y devuelve sus datos. */
export async function registrarCliente(): Promise<ClientePrueba> {
  const identidad = identidadAleatoria();
  const nombres = nombreAleatorio();
  const correo = correoUnico();
  const password = passwordClientes();
  await llamarSpring('/clientes', {
    datosPersonales: {
      ...nombres,
      fechaNacimiento: identidad.fechaNacimiento,
      curp: identidad.curp,
      rfc: identidad.rfc,
      sexo: identidad.sexo,
      nacionalidad: 'México',
      estadoCivil: 'SOLTERO',
    },
    contacto: { correo, telefonoMovil: telefonoAleatorio() },
    domicilio: {
      calle: 'Avenida Insurgentes Sur',
      numeroExterior: '1602',
      colonia: 'Crédito Constructor',
      municipio: 'Benito Juárez',
      estado: 'Ciudad de México',
      codigoPostal: '03940',
      pais: 'México',
    },
    informacionLaboral: { ocupacion: 'Ingeniera de software', empresa: 'Taller de Pruebas', ingresoMensual: 32000 },
    password,
  });
  return { ...identidad, ...nombres, correo, password };
}

export type DatoPago = 'TELEFONO' | 'REFERENCIA' | 'NINGUNO';

export interface ProductoCatalogo {
  idProducto: number;
  nombreProducto: string;
  precio: number;
}

export interface ServicioCatalogo {
  idServicio: number;
  servicio: string;
  tipoFront: number;
  datoPago: DatoPago;
  disponible: boolean;
  productos: ProductoCatalogo[];
}

interface Pagina<T> {
  contenido: T[];
  totalPaginas: number;
}

/**
 * El primer servicio disponible que pide `dato`: con TELEFONO, una recarga de monto fijo (tipoFront 1) con un
 * producto de $200 o menos; con REFERENCIA, un pago de servicio (tipoFront 2).
 */
export async function servicioConDato(dato: 'TELEFONO' | 'REFERENCIA'): Promise<ServicioCatalogo> {
  const tipoFront = dato === 'TELEFONO' ? 1 : 2;
  for (let pagina = 0; pagina < 20; pagina += 1) {
    const resultado = await llamarSpring<Pagina<ServicioCatalogo>>('/productos/consulta', {
      soloDisponibles: true,
      pagina,
      tamanio: 50,
    });
    const servicio = resultado.contenido.find(
      (candidato) =>
        candidato.datoPago === dato &&
        candidato.tipoFront === tipoFront &&
        (tipoFront === 2 || candidato.productos.some((producto) => producto.precio <= 200)),
    );
    if (servicio) {
      return servicio;
    }
    if (pagina + 1 >= resultado.totalPaginas) {
      break;
    }
  }
  throw new Error(`El catálogo no tiene un servicio disponible que pida ${dato}`);
}
