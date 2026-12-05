import { z } from 'zod';

export const esquemaEnrolamientoTotp = z.object({
  uriOtpauth: z.string(),
  secreto: z.string(),
});
export type EnrolamientoTotp = z.infer<typeof esquemaEnrolamientoTotp>;

export const esquemaCodigosRecuperacion = z.object({
  codigos: z.array(z.string()),
});
export type CodigosRecuperacion = z.infer<typeof esquemaCodigosRecuperacion>;
