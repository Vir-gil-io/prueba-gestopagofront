'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useId, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Aviso } from '@/compartido/ui/Aviso';
import { Boton } from '@/compartido/ui/Boton';
import { Dialogo } from '@/compartido/ui/Dialogo';
import { esquemaCodigoTotp, type ValoresCodigoTotp } from '../esquemas/seguridad';
import { CampoCodigoTotp } from './CampoCodigoTotp';
import { avisoDeErrorDeCodigo } from './errores';

export interface DialogoCodigoTotpProps<T> {
  titulo: string;
  descripcion: ReactNode;
  textoConfirmar: string;
  variante?: 'principal' | 'peligro';
  operacion: (codigo: string) => Promise<T>;
  onExito: (datos: T) => void;
  onCerrar: () => void;
}

/**
 * Confirma una operación sensible con el código actual de la app: el servidor lo valida, cuenta los intentos y
 * responde 429 si son demasiados. El código equivocado se marca en el campo; lo demás, en un aviso.
 */
export function DialogoCodigoTotp<T>({
  titulo,
  descripcion,
  textoConfirmar,
  variante = 'principal',
  operacion,
  onExito,
  onCerrar,
}: DialogoCodigoTotpProps<T>) {
  const idFormulario = useId();
  const [aviso, setAviso] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<ValoresCodigoTotp>({ resolver: zodResolver(esquemaCodigoTotp), defaultValues: { codigo: '' } });
  const mutacion = useMutation({
    mutationFn: operacion,
    onSuccess: onExito,
    onError: (error) => setAviso(avisoDeErrorDeCodigo(error, setError, 'codigo')),
  });

  return (
    <Dialogo
      abierto
      titulo={titulo}
      descripcion={descripcion}
      onCerrar={onCerrar}
      acciones={
        <>
          <Boton type="submit" form={idFormulario} variante={variante} cargando={mutacion.isPending}>
            {textoConfirmar}
          </Boton>
          <Boton variante="secundario" onClick={onCerrar} disabled={mutacion.isPending}>
            Cancelar
          </Boton>
        </>
      }
    >
      <form
        id={idFormulario}
        noValidate
        onSubmit={handleSubmit(({ codigo }) => {
          setAviso(null);
          mutacion.mutate(codigo);
        })}
      >
        <CampoCodigoTotp id={`${idFormulario}-codigo`} error={errors.codigo?.message} registro={register('codigo')} />
        {aviso && <Aviso tono="error">{aviso}</Aviso>}
      </form>
    </Dialogo>
  );
}
