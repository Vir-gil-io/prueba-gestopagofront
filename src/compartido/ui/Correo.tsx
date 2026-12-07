/**
 * Un correo que, si no cabe, se parte antes de la arroba ("maria.fernanda" / "@empresa.com.mx") y no a media
 * palabra. El texto no cambia: `<wbr>` solo ofrece el punto de corte.
 */
export function Correo({ valor }: { valor: string }) {
  const arroba = valor.lastIndexOf('@');
  if (arroba <= 0) {
    return <>{valor}</>;
  }
  return (
    <>
      {valor.slice(0, arroba)}
      <wbr />
      {valor.slice(arroba)}
    </>
  );
}
