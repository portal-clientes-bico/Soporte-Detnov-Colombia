import { z } from "zod";
import type { SoporteEstadoTraduccion, SoporteOrganizacion } from "@/lib/db";
import {
  CONFIANZA_VALUES,
  DOCUMENTO_TIPO_VALUES,
  ESTADO_TRADUCCION_VALUES,
  FAMILIA_PRODUCTO_VALUES,
  FUENTE_TIPO_VALUES,
  GARANTIA_ESTADO_VALUES,
  GARANTIA_RESOLUCION_VALUES,
  HALLAZGO_ESTADO_VALUES,
  HALLAZGO_TIPO_VALUES,
  IDIOMA_VALUES,
  INSTRUCTIVO_ESTADO_VALUES,
  INSTRUCTIVO_TIPO_VALUES,
  ORGANIZACION_VALUES,
  PREGUNTA_ESTADO_VALUES,
  PREGUNTA_PRIORIDAD_VALUES,
  PREGUNTA_TIPO_VALUES,
  PRODUCTO_ESTADO_VALUES,
  TAREA_ESTADO_VALUES,
  TAREA_PRIORIDAD_VALUES,
} from "@/lib/tipos";

const textoOpcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : null));

const urlOpcional = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\//i.test(v), "La URL debe empezar por http:// o https://");

const emailOpcional = z
  .string()
  .trim()
  .max(200)
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Email invalido");

const organizacionOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v): v is SoporteOrganizacion | null => v === null || (ORGANIZACION_VALUES as string[]).includes(v), "Organizacion invalida");

const estadoTraduccionOpcional = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v): v is SoporteEstadoTraduccion | null => v === null || (ESTADO_TRADUCCION_VALUES as string[]).includes(v), "Estado de traduccion invalido");

export const marcaSchema = z.object({
  nombre: z.string().trim().min(2).max(100),
  descripcion: textoOpcional(2000),
});

export const productoSchema = z.object({
  marcaId: z.string().min(1),
  referencia: z.string().trim().min(1).max(60),
  nombre: z.string().trim().min(2).max(200),
  familia: z.enum(FAMILIA_PRODUCTO_VALUES),
  generacion: textoOpcional(60),
  estado: z.enum(PRODUCTO_ESTADO_VALUES),
  descripcion: textoOpcional(2000),
  notas: textoOpcional(5000),
  especificacionesTexto: z.string().max(20000).optional(),
  sustituyeA: textoOpcional(60),
  sustituidaPor: textoOpcional(60),
  precioAsignado: z.boolean().optional(),
});

export const productoPatchSchema = productoSchema.omit({ marcaId: true }).partial();

export const compatibilidadSchema = z.object({
  compatibleId: z.string().min(1),
  nota: textoOpcional(500),
});

export const documentoCamposSchema = z.object({
  tipo: z.enum(DOCUMENTO_TIPO_VALUES),
  titulo: z.string().trim().min(3).max(250),
  codigo: textoOpcional(60),
  revision: textoOpcional(60),
  fechaEmision: textoOpcional(30),
  idioma: z.enum(IDIOMA_VALUES),
  fuenteId: textoOpcional(200),
  urlOrigen: urlOpcional,
  confianza: z.enum(CONFIANZA_VALUES),
  notas: textoOpcional(5000),
  /** Id del Documento (en ingles, normalmente) del que este es traduccion. Ver modulo
   * Traducciones -- traducciones-manager.tsx. */
  traduccionDeId: textoOpcional(200),
  estadoTraduccion: estadoTraduccionOpcional,
});

export const fuenteSchema = z.object({
  marcaId: z.string().min(1),
  nombre: z.string().trim().min(2).max(120),
  tipo: z.enum(FUENTE_TIPO_VALUES),
  prioridad: z.coerce.number().int().min(1).max(99),
  url: urlOpcional,
  descripcion: textoOpcional(2000),
});

export const fuentePatchSchema = fuenteSchema.omit({ marcaId: true }).partial();

export const hallazgoSchema = z.object({
  marcaId: z.string().min(1),
  productoId: textoOpcional(200),
  tipo: z.enum(HALLAZGO_TIPO_VALUES),
  estado: z.enum(HALLAZGO_ESTADO_VALUES).optional(),
  titulo: z.string().trim().min(3).max(200),
  contenido: z.string().trim().min(3).max(10000),
});

export const hallazgoPatchSchema = hallazgoSchema.omit({ marcaId: true }).partial();

/**
 * Base sin marcaId/productos/estado. Los campos "textoOpcional" combinan
 * .optional() con .transform(), asi que un PATCH que solo cambia un campo
 * (ej. {estado: "CERRADA"}) NO debe validarse contra este objeto directo:
 * ZodEffects siempre corre su transform incluso si la clave vino ausente,
 * lo que convertiria "ausente" en null y borraria el campo al hacer
 * Object.assign. Por eso preguntaPatchSchema se deriva con .partial(),
 * que envuelve cada campo en un ZodOptional adicional y sí corta en corto
 * antes de tocar el transform (mismo patron que documentoPatchSchema y
 * hallazgoPatchSchema).
 */
export const preguntaCamposSchema = z.object({
  prioridad: z.enum(PREGUNTA_PRIORIDAD_VALUES),
  /** Opcional: al crear, si no viene, queda GENERAL (ver POST /api/preguntas). */
  tipo: z.enum(PREGUNTA_TIPO_VALUES).optional(),
  /** Usuario a cargo de la pregunta; la Organizacion se consulta a partir de este usuario
   * (ver getPreguntasDeMarca), ya no se guarda en la pregunta. */
  asignadoAUsuarioId: textoOpcional(60),
  titulo: z.string().trim().min(3).max(250),
  contenido: z.string().trim().min(3).max(10000),
  autor: z.string().trim().min(1).max(120),
  respondedor: textoOpcional(120),
  respuesta: textoOpcional(10000),
});

export const preguntaSchema = preguntaCamposSchema.extend({
  marcaId: z.string().min(1),
  productos: z.array(z.string().min(1)).optional(),
  documentos: z.array(z.string().min(1)).optional(),
});

// La respuesta ya no se edita directo: se arma con el hilo de mensajes (ver src/lib/hilo.ts).
export const preguntaPatchSchema = preguntaCamposSchema.omit({ respondedor: true, respuesta: true }).partial().extend({
  estado: z.enum(PREGUNTA_ESTADO_VALUES).optional(),
});

/** Mensaje del hilo de una pregunta: respuesta o contrapregunta. */
export const mensajePreguntaSchema = z.object({
  tipo: z.enum(["RESPUESTA", "CONTRAPREGUNTA"]),
  texto: z.string().trim().min(2).max(20000),
});

export const preguntaArchivoCamposSchema = z.object({
  tipo: z.enum(DOCUMENTO_TIPO_VALUES),
  titulo: z.string().trim().min(3).max(250),
  notas: textoOpcional(2000),
});

const pieOpcional = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null));

export const bloqueInstructivoSchema = z.discriminatedUnion("tipo", [
  z.object({ tipo: z.literal("TEXTO"), texto: z.string().trim().min(1, "Hay un bloque de texto vacio").max(20000) }),
  z.object({
    tipo: z.literal("IMAGEN"),
    archivoPath: z
      .string()
      .min(1)
      .max(500)
      .refine((v) => !v.split("/").some((s) => s === ".." || s === "."), "Ruta de imagen invalida"),
    archivoNombre: z.string().trim().min(1).max(250),
    pie: pieOpcional,
  }),
  z.object({ tipo: z.literal("VIDEO"), youtubeId: z.string().regex(/^[\w-]{11}$/, "Video de YouTube invalido"), pie: pieOpcional }),
]);

/** Mismo patron que preguntaCamposSchema: el PATCH se deriva con .partial() para no
 * convertir campos ausentes en null. */
export const instructivoCamposSchema = z.object({
  tipo: z.enum(INSTRUCTIVO_TIPO_VALUES),
  titulo: z.string().trim().min(3).max(250),
  resumen: textoOpcional(2000),
  bloques: z.array(bloqueInstructivoSchema).max(200),
  productoIds: z.array(z.string().min(1)).max(200),
});

export const instructivoSchema = instructivoCamposSchema.extend({
  marcaId: z.string().min(1),
});

export const instructivoPatchSchema = instructivoCamposSchema.partial().extend({
  estado: z.enum(INSTRUCTIVO_ESTADO_VALUES).optional(),
});

const fechaDia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha invalida (AAAA-MM-DD)");

/** Mismo patron que preguntaCamposSchema: el PATCH se deriva con .partial(). */
export const tareaCamposSchema = z.object({
  titulo: z.string().trim().min(3).max(250),
  descripcion: textoOpcional(10000),
  fecha: fechaDia,
  fechaPara: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Fecha para invalida (AAAA-MM-DD)"),
  prioridad: z.enum(TAREA_PRIORIDAD_VALUES),
  productoId: textoOpcional(60),
  asignadoAUsuarioId: textoOpcional(60),
  hallazgos: textoOpcional(10000),
});

export const tareaSchema = tareaCamposSchema.extend({
  marcaId: z.string().min(1),
});

export const tareaPatchSchema = tareaCamposSchema.partial().extend({
  estado: z.enum(TAREA_ESTADO_VALUES).optional(),
});

const fechaDiaOpcional = z
  .string()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Fecha invalida (AAAA-MM-DD)");

export const itemGarantiaSchema = z.object({
  id: z.string().trim().max(60).optional(),
  productoId: textoOpcional(60),
  referencia: z.string().trim().min(1, "Indica la referencia de cada unidad").max(120),
  serial: z.string().trim().min(1, "Indica el serial de cada unidad").max(120),
  cantidad: z.coerce.number().int().min(1).max(10000).default(1),
  lote: textoOpcional(120),
  falla: textoOpcional(1000),
});

/** Campos editables del ticket (el estado cambia por /eventos, que deja rastro en la bitacora). */
export const garantiaCamposSchema = z.object({
  titulo: z.string().trim().min(3).max(250),
  prioridad: z.enum(TAREA_PRIORIDAD_VALUES),
  clienteNombre: z.string().trim().min(2, "Indica el cliente").max(200),
  clienteNit: textoOpcional(60),
  clienteContacto: textoOpcional(200),
  clienteTelefono: textoOpcional(60),
  clienteEmail: textoOpcional(200),
  clienteCiudad: textoOpcional(120),
  proyecto: textoOpcional(250),
  facturaVenta: textoOpcional(120),
  fechaCompra: fechaDiaOpcional,
  fechaInstalacion: fechaDiaOpcional,
  items: z.array(itemGarantiaSchema).min(1, "Agrega al menos un producto con su serial").max(500),
  descripcionFalla: z.string().trim().min(3, "Describe la condicion de falla").max(50000),
  diagnostico: textoOpcional(50000),
  rmaFabricante: textoOpcional(120),
  guiaEnvio: textoOpcional(250),
  resolucion: z.enum(GARANTIA_RESOLUCION_VALUES).nullish().transform((v) => v ?? null),
  resolucionNotas: textoOpcional(50000),
  asignadoAUsuarioId: textoOpcional(60),
});

export const garantiaSchema = garantiaCamposSchema.extend({
  marcaId: z.string().min(1),
});

export const garantiaPatchSchema = garantiaCamposSchema.partial();

/** Cambio de estado y/o comentario en la bitacora. */
export const eventoGarantiaSchema = z
  .object({
    estado: z.enum(GARANTIA_ESTADO_VALUES).optional(),
    texto: z.string().trim().max(50000).default(""),
  })
  .refine((v) => !!v.estado || v.texto.length > 0, "Escribe un comentario o elige un estado");

const idiomaOpcional = z.enum(["es", "en", "zh"]).optional();

export const usuarioSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  email: emailOpcional,
  organizacion: organizacionOpcional,
  idioma: idiomaOpcional,
});

export const usuarioPatchSchema = usuarioSchema.partial();

const emailRequerido = z
  .string()
  .trim()
  .min(3)
  .max(200)
  .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Email invalido");

/** Crear usuario con acceso: requiere email (es el identificador de inicio de sesion) y contrasena. */
export const usuarioConPasswordSchema = z.object({
  nombre: z.string().trim().min(1).max(120),
  email: emailRequerido,
  password: z.string().min(4).max(200),
  organizacion: organizacionOpcional,
  idioma: idiomaOpcional,
});

/** Establecer o cambiar la contrasena de un usuario existente (accion separada del PATCH normal). */
export const usuarioPasswordSchema = z.object({
  password: z.string().min(4).max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

export const chatbotPreguntaSchema = z.object({
  pregunta: z.string().trim().min(3).max(2000),
});
