import { z } from "zod";

export const invitationSchema = z.object({
  email: z.string().trim().email("Informe um e-mail válido.").max(254),
  role: z.enum(["ADMIN", "MEMBER"]),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(32).max(100),
  name: z.string().trim().min(2).max(100).optional(),
  password: z.string().min(12).max(72).optional(),
});
