'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useId, useState } from 'react';
import type { SesionConTotp } from '@/compartido/contrato/autenticacion';
import { CLAVE_SESION } from '@/compartido/http/clienteConsultas';
import { useLatidoSesion } from '@/compartido/hooks/useLatidoSesion';
import { Aviso } from '@/compartido/ui/Aviso';
import { Esqueleto } from '@/compartido/ui/Esqueleto';
import { ActivacionTotp } from './ActivacionTotp';
import { CodigosRecuperacion } from './CodigosRecuperacion';
import { DesactivacionTotp } from './DesactivacionTotp';
import { RegeneracionCodigos } from './RegeneracionCodigos';
import estilos from './Seguridad.module.css';

/** Cada aviso lleva su número: si el texto se repite, el aviso se vuelve a montar y recibe el foco otra vez. */
interface AvisoExito {
  texto: string;
  numero: number;
}

interface CodigosPorGuardar {
  codigos: string[];
  /** Lo que se confirma cuando la persona termina de guardarlos. */
  alTerminar: string;
}

/**
 * La app autenticadora: activarla, desactivarla o generar códigos nuevos. Los códigos se guardan aquí y no en
 * la sesión: el latido puede traer `totpActivo: true` antes de que la persona termine de guardarlos y no deben
 * desaparecer. El estado de la sesión se ajusta en caché (el BFF ya actualizó su cookie), sin otra petición.
 */
export function AppAutenticadora() {
  const idTitulo = useId();
  const cliente = useQueryClient();
  const { sesion } = useLatidoSesion();
  const [porGuardar, setPorGuardar] = useState<CodigosPorGuardar | null>(null);
  const [exito, setExitoActual] = useState<AvisoExito | null>(null);
  const setExito = (texto: string | null) =>
    setExitoActual((anterior) => (texto ? { texto, numero: (anterior?.numero ?? 0) + 1 } : null));

  const fijarTotp = (totpActivo: boolean) =>
    cliente.setQueryData<SesionConTotp>(CLAVE_SESION, (actual) => (actual ? { ...actual, totpActivo } : actual));

  const mostrarCodigos = (codigos: string[], alTerminar: string) => {
    setExito(null);
    setPorGuardar({ codigos, alTerminar });
  };

  let contenido;
  if (porGuardar) {
    contenido = (
      <CodigosRecuperacion
        codigos={porGuardar.codigos}
        onListo={() => {
          fijarTotp(true);
          setExito(porGuardar.alTerminar);
          setPorGuardar(null);
        }}
      />
    );
  } else if (!sesion) {
    contenido = <Esqueleto lineas={2} />;
  } else if (sesion.totpActivo) {
    contenido = (
      <>
        <p className={estilos.estadoTotp}>
          <span className={`${estilos.insignia} ${estilos.activa}`}>Activa</span>
          Al entrar puedes escribir el código de tu app o pedir uno por correo.
        </p>
        <div className={estilos.acciones}>
          <RegeneracionCodigos
            onCodigos={(codigos) => mostrarCodigos(codigos, 'Tus códigos anteriores ya no sirven. Usa los nuevos.')}
          />
          <DesactivacionTotp
            onDesactivada={() => {
              fijarTotp(false);
              setExito('Desactivamos la app autenticadora. Te enviamos un aviso a tu correo.');
            }}
          />
        </div>
      </>
    );
  } else {
    contenido = (
      <>
        <p className={estilos.estadoTotp}>
          <span className={estilos.insignia}>No activa</span>
          Hoy entras con un código que te enviamos por correo.
        </p>
        <ActivacionTotp
          onActivada={(codigos) =>
            mostrarCodigos(codigos, 'Activamos la app autenticadora. Te enviamos un aviso a tu correo.')
          }
        />
      </>
    );
  }

  return (
    <section className={estilos.seccion} aria-labelledby={idTitulo}>
      <h2 id={idTitulo} className={estilos.tituloSeccion}>
        App autenticadora
      </h2>
      <p className={estilos.descripcion}>
        Con una app como Google Authenticator entras con un código que cambia cada 30 segundos, sin esperar el
        correo. Si pierdes el teléfono, entras con el código por correo o con un código de recuperación.
      </p>
      {exito && (
        <Aviso key={exito.numero} tono="exito" enfocar>
          {exito.texto}
        </Aviso>
      )}
      {contenido}
    </section>
  );
}
