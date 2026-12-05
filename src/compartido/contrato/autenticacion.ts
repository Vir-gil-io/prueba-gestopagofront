import { z } from 'zod';

export const esquemaRol = z.enum(['CLIENTE', 'EJECUTIVO']);
export type Rol = z.infer<typeof esquemaRol>;

export const esquemaMetodo = z.enum(['CORREO', 'TOTP', 'RECUPERACION']);
export type MetodoSegundoFactor = z.infer<typeof esquemaMetodo>;
