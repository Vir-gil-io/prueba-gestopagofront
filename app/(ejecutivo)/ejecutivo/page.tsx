import { redirect } from 'next/navigation';

/** /ejecutivo no tiene pantalla propia: empieza en la búsqueda de clientes. */
export default function PaginaEjecutivo() {
  redirect('/ejecutivo/clientes');
}
