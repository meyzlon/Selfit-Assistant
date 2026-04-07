import { z } from "zod";

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_KEY_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATETIME_LOCAL_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

const optionalText = z
  .string()
  .trim()
  .max(1000, "Maximo de 1000 caracteres.")
  .optional()
  .or(z.literal(""));

const optionalDate = z
  .string()
  .regex(DATE_KEY_REGEX, "Data invalida. Use YYYY-MM-DD.")
  .optional()
  .or(z.literal(""));

const optionalTime = z
  .string()
  .regex(TIME_KEY_REGEX, "Horario invalido. Use HH:MM.")
  .optional()
  .or(z.literal(""));

const optionalDateTime = z
  .string()
  .regex(
    DATETIME_LOCAL_REGEX,
    "Lembrete invalido. Use YYYY-MM-DDTHH:MM.",
  )
  .optional()
  .or(z.literal(""));

export const createReminderSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Titulo obrigatorio.")
    .max(120, "Maximo de 120 caracteres."),
  notes: optionalText,
  taskDate: optionalDate,
  startTime: optionalTime,
  endTime: optionalTime,
  remindAt: optionalDateTime,
});

export const updateReminderSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Titulo obrigatorio.")
    .max(120, "Maximo de 120 caracteres.")
    .optional(),
  notes: optionalText,
  taskDate: optionalDate,
  startTime: optionalTime,
  endTime: optionalTime,
  remindAt: optionalDateTime,
  isDone: z.boolean().optional(),
});
