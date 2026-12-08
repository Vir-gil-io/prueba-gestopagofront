// Simulador local de GestoPago (sendTx.do, confirmTx.do y authenticate) para generar evidencias sin
// enviar ventas al proveedor real. Reproduce las respuestas XML de su documentación.
//
//   set GESTOPAGO_CLAVE_CIFRADO=<llave AES-256 en Base64>   (la misma que usa la API)
//   set GESTOPAGO_VECTOR_CIFRADO=<vector en Base64>
//   set GESTOPAGO_SERVICE_TOKEN=<token esperado>
//   node simulador_gestopago.mjs 8099
//
// El escenario se elige con la referencia del recibo (pagos de servicio):
//   RECHAZO02...  -> código 02 (saldo insuficiente del distribuidor): la API reintegra
//   TOKEN403...   -> HTTP 403 token expirado: la API reintegra (no procesada)
//   TIMEOUT...    -> responde después del timeout de la API; la venta SÍ se aplica (confirmTx: 06)
//   TIEMPO82...   -> código 82 tiempo de espera; la venta NO se aplicó (confirmTx: 70)
//   cualquier otra referencia o una recarga -> código 01 aplicada
import { createServer } from 'node:http';
import { createDecipheriv } from 'node:crypto';

const puerto = Number(process.argv[2] ?? 8099);
const llave = Buffer.from(process.env.GESTOPAGO_CLAVE_CIFRADO ?? '', 'base64');
const vector = Buffer.from(process.env.GESTOPAGO_VECTOR_CIFRADO ?? '', 'base64');
const tokenEsperado = `Bearer ${process.env.GESTOPAGO_SERVICE_TOKEN ?? ''}`;
const demoraTimeoutMs = Number(process.env.SIMULADOR_DEMORA_MS ?? 5000);
if (llave.length !== 32 || vector.length !== 16) {
  console.error('Defina GESTOPAGO_CLAVE_CIFRADO (32 bytes) y GESTOPAGO_VECTOR_CIFRADO (16 bytes) en Base64');
  process.exit(1);
}

const ventas = new Map(); // upc -> { autorizacion, idTx, aplicada }
let consecutivo = 100074211;

const descifrar = (base64) => {
  const descifrador = createDecipheriv('aes-256-cbc', llave, vector);
  return JSON.parse(descifrador.update(base64, 'base64', 'utf8') + descifrador.final('utf8'));
};
const xml = (contenido) => `<?xml version='1.0' encoding='UTF-8'?>\n<RESPONSE>${contenido}</RESPONSE>`;
const mensaje = (codigo, texto, extra = '') => `<MENSAJE><CODIGO>${codigo}</CODIGO><TEXTO>${texto}</TEXTO>${extra}</MENSAJE>`;

function sendTx(carga) {
  const referencia = String(carga.referencia ?? '');
  if (referencia.startsWith('RECHAZO02')) {
    return { cuerpo: xml(`<NUM_AUTORIZACION>-1</NUM_AUTORIZACION>${mensaje('02', 'Saldo insuficiente')}`) };
  }
  if (referencia.startsWith('TIEMPO82')) {
    ventas.set(carga.upc, { aplicada: false });
    return { cuerpo: xml(`<NUM_AUTORIZACION>-1</NUM_AUTORIZACION>${mensaje('82', 'Tiempo de espera alcanzado, la transaccion no ha sido registrada')}`) };
  }
  const autorizacion = String(consecutivo++);
  const idTx = String(291620000 + ventas.size);
  ventas.set(carga.upc, { autorizacion, idTx, aplicada: true });
  const canjeable = String(carga.telefono).startsWith('#');
  const extra = `<REFERENCIA>${referencia}</REFERENCIA>`
    + (canjeable ? '<PIN>40919958</PIN><legend><![CDATA[1. Visita el sitio del proveedor 2. Ingresa el codigo]]></legend>' : '');
  return {
    demora: referencia.startsWith('TIMEOUT') ? demoraTimeoutMs : 0,
    cuerpo: xml(`<ID_TX>${idTx}</ID_TX><NUM_AUTORIZACION>${autorizacion}</NUM_AUTORIZACION><SALDO>154997.91</SALDO>`
      + `<COMISION>6.0</COMISION><FECHA>${new Date().toISOString()}</FECHA><MONTO>${carga.montoPago ?? ''}</MONTO>`
      + mensaje('01', 'Operacion realizada con exito', extra)),
  };
}

function confirmTx(carga) {
  const venta = ventas.get(carga.upc);
  if (venta?.aplicada) {
    return { cuerpo: xml(`<NUM_AUTORIZACION>${venta.autorizacion}</NUM_AUTORIZACION>`
      + mensaje('06', `La transaccion fue aplicada exitosamente. Autorizacion [${venta.autorizacion}] idTicket[${venta.idTx}]`,
        `<ID_TX>${venta.idTx}</ID_TX>`)) };
  }
  return { cuerpo: xml(`<NUM_AUTORIZACION>0</NUM_AUTORIZACION>${mensaje('70', 'La transaccion no fue aplicada', '<ID_TX>-1</ID_TX>')}`) };
}

createServer((peticion, respuesta) => {
  let cuerpo = '';
  peticion.on('data', (parte) => { cuerpo += parte; });
  peticion.on('end', () => {
    const ruta = peticion.url.split('?')[0];
    const responder = (status, tipo, contenido, demora = 0) => setTimeout(() => {
      respuesta.writeHead(status, { 'Content-Type': tipo });
      respuesta.end(contenido);
    }, demora);

    if (ruta.endsWith('/authenticate/')) {
      return responder(200, 'application/json', JSON.stringify({ token: 'token-simulado', token_type: 'Bearer', expires_in: 86400 }));
    }
    const formulario = new URLSearchParams(cuerpo);
    let carga;
    try {
      carga = descifrar(formulario.get('signed') ?? '');
    } catch {
      console.log(`${ruta} -> 400 carga no descifrable`);
      return responder(400, 'text/plain', 'carga no valida');
    }
    if (peticion.headers.authorization !== tokenEsperado || String(carga.referencia ?? '').startsWith('TOKEN403')) {
      console.log(`${ruta} upc=${carga.upc} -> 403 token expirado`);
      return responder(403, 'application/json', JSON.stringify({ success: false, token: 'EXPIRED',
        message: 'Your token is expired. Is just valid for 24 hours, get a new token with the /authenticate/ method' }));
    }
    const resultado = ruta.endsWith('/sendTx.do') ? sendTx(carga) : ruta.endsWith('/confirmTx.do') ? confirmTx(carga) : null;
    if (!resultado) return responder(404, 'text/plain', 'ruta no simulada');
    const codigo = resultado.cuerpo.match(/<CODIGO>(\d+)<\/CODIGO>/)[1];
    console.log(`${ruta} upc=${carga.upc} servicio=${carga.idServicio} producto=${carga.idProducto} -> código ${codigo}`
      + (resultado.demora ? ` (responde en ${resultado.demora} ms)` : ''));
    return responder(200, 'text/xml;charset=UTF-8', resultado.cuerpo, resultado.demora);
  });
}).listen(puerto, '127.0.0.1', () => console.log(`Simulador de GestoPago en http://127.0.0.1:${puerto}`));
