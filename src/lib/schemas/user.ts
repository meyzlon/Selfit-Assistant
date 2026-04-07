import { UserRole } from "@prisma/client";
import { z } from "zod";

const passwordSchema = z
  .string()
  .min(6, "Senha deve ter ao menos 6 caracteres.")
  .max(64, "Senha deve ter no maximo 64 caracteres.");

export const createUserSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatorio."),
  email: z.email("Email invalido."),
  password: passwordSchema,
  role: z.enum([UserRole.ADMIN, UserRole.COLLABORATOR]),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2, "Nome obrigatorio.").optional(),
  email: z.email("Email invalido.").optional(),
  password: passwordSchema.optional(),
  role: z.enum([UserRole.ADMIN, UserRole.COLLABORATOR]).optional(),
});
