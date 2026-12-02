import { z } from "zod";

export const providerProfileSchema = z.object({
  displayName: z.string().trim().min(2, "Informe o nome que aparecerá no perfil.").max(120),
  bio: z.string().trim().max(600, "A descrição pode ter até 600 caracteres."),
  phone: z.string().trim().max(30).optional(),
  whatsapp: z.string().trim().max(30).optional(),
  categoryIds: z.array(z.string().min(1)).max(50, "Selecione menos categorias."),
  citiesText: z.string().trim().max(2500),
  isPublished: z.boolean(),
});
