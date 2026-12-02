import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome.").max(100),
  companyName: z.string().trim().min(2, "Informe o nome do seu negócio.").max(120),
  email: z.string().trim().email("Informe um e-mail válido.").max(254),
  password: z
    .string()
    .min(12, "Use pelo menos 12 caracteres.")
    .max(72, "A senha pode ter no máximo 72 caracteres."),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Informe seu e-mail ou nome de usuário.").max(254),
  password: z.string().min(1, "Informe sua senha.").max(72),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
