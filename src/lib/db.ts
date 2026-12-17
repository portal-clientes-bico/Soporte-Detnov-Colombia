import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { Pool } from "pg";

/**
 * Base de datos de la herramienta: un unico objeto JSON (el mismo `Db` de
 * siempre) que segun el entorno vive en disco (data/db.json, uso local en un
 * solo computador) o en una fila de Postgres (columna jsonb, despliegue en
 * Vercel). El modo se elige solo con la presencia de POSTGRES_URL -- ningun
 * otro archivo del proyecto (queries.ts, schemas.ts, las rutas de API) sabe
 * ni le importa cual de los dos esta activo, porque ambos exponen la misma
 * API (leerDb/escribirDb/mutarDb) sobre el mismo objeto Db en memoria.
 */

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "db.json");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
/** Texto extraido de los archivos confirmados, para el ChatBot. Un JSON por documento
 * (paginado), nunca contenido subido directamente por un usuario. */
export const TEXTO_EXTRAIDO_DIR = path.join(DATA_DIR, "uploads-texto");
/** Vectores de embedding (busqueda semantica local) calculados sobre el texto extraido, uno
 * por pagina. Ver src/lib/embeddings.ts. */
export const EMBEDDINGS_DIR = path.join(DATA_DIR, "uploads-embeddings");

export type SoporteFuenteTipo =
  | "FABRICANTE"
  | "CERTIFICADOR"
  | "GRUPO_EMPRESARIAL"
  | "REGULATORIO"
  | "ADUANAS"
  | "DISTRIBUIDOR"
  | "MARKETPLACE"
  | "INTERNO"
  | "OTRO";

export type SoporteProductoEstado = "ACTIVO" | "NUEVO" | "PENDIENTE" | "DESCONTINUADO" | "RENOMBRADO" | "INTERNO";

export type SoporteDocumentoTipo =
  | "DATASHEET"
  | "MANUAL_INSTALACION"
  | "MANUAL_USUARIO"
  | "MANUAL_PROGRAMACION"
  | "DIAGRAMA_CABLEADO"
  | "CATALOGO"
  | "BROCHURE"
  | "GUIA_APLICACION"
  | "CERTIFICADO"
  | "LISTADO_UL"
  | "PRESENTACION"
  | "CASO_ESTUDIO"
  | "VIDEO"
  | "SOFTWARE"
  | "INSTRUCTIVO"
  | "LISTA_PRECIOS"
  | "REGISTRO_EXPORTACION"
  | "OTRO";

export type SoporteIdioma = "EN" | "ES" | "ZH" | "FR" | "OTRO";
export type SoporteConfianza = "CONFIRMADO" | "PROBABLE" | "PENDIENTE";
export type SoporteEstadoTraduccion = "BORRADOR" | "EN_REVISION" | "APROBADO";
export type SoporteHallazgoTipo = "REGLA" | "DISCREPANCIA" | "PENDIENTE" | "HALLAZGO";
export type SoporteHallazgoEstado = "ABIERTO" | "RESUELTO";
export type SoportePreguntaPrioridad = "CRITICA" | "ALTA" | "MEDIA" | "BAJA";
export type SoportePreguntaTipo = "GENERAL" | "INCONGRUENCIA_DOCUMENTACION";
export type SoportePreguntaEstado = "BORRADOR" | "ABIERTA" | "CERRADA";
/** Organizacion a la que pertenece un usuario. La "Organizacion" de una pregunta ya no se
 * elige a mano: se consulta a partir del usuario asignado (ver Pregunta.asignadoAUsuarioId
 * y getPreguntasDeMarca en queries.ts). */
export type SoporteOrganizacion = "DISTRIBUIDOR" | "MAPLE_ARMOR" | "DETNOV";
export type SoporteInstructivoTipo = "INSTRUCTIVO" | "DIAGNOSTICO";
/** Solo los PUBLICADO se ven en el sitio publico de ayuda (/ayuda/<marca>), sin clave. */
export type SoporteInstructivoEstado = "EN_ELABORACION" | "PUBLICADO";
export type SoporteTareaPrioridad = "ALTA" | "MEDIA" | "BAJA";
export type SoporteTareaEstado = "PENDIENTE" | "EN_PROGRESO" | "COMPLETADA";

/** Flujo de un ticket de garantia: se arma (Borrador), se envia al fabricante, el fabricante lo
 * revisa (y puede pedir mas informacion), lo aprueba o rechaza, y se cierra cuando el cliente
 * recibe la solucion. */
export type SoporteGarantiaEstado = "BORRADOR" | "ENVIADA" | "EN_REVISION" | "INFO_SOLICITADA" | "APROBADA" | "RECHAZADA" | "CERRADA";
export type SoporteGarantiaResolucion = "REEMPLAZO" | "REPARACION" | "NOTA_CREDITO" | "SIN_FALLA" | "FUERA_DE_GARANTIA" | "OTRA";

export interface Especificacion {
  grupo: string;
  nombre: string;
  valor: string;
}

export interface Marca {
  id: string;
  slug: string;
  nombre: string;
  descripcion: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Fuente {
  id: string;
  marcaId: string;
  nombre: string;
  tipo: SoporteFuenteTipo;
  prioridad: number;
  url: string | null;
  descripcion: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Producto {
  id: string;
  marcaId: string;
  referencia: string;
  nombre: string;
  familia: string;
  generacion: string | null;
  estado: SoporteProductoEstado;
  descripcion: string | null;
  notas: string | null;
  especificaciones: Especificacion[];
  sustituyeA: string | null;
  sustituidaPor: string | null;
  /** Solo indica si el producto tiene precio asignado; el valor del precio no se guarda en el
   * portal. Opcional en el tipo porque los productos anteriores a este campo no lo tienen
   * (se lee como false). */
  precioAsignado?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Compatibilidad {
  id: string;
  productoId: string;
  compatibleId: string;
  nota: string | null;
}

export interface Documento {
  id: string;
  marcaId: string;
  fuenteId: string | null;
  tipo: SoporteDocumentoTipo;
  titulo: string;
  codigo: string | null;
  revision: string | null;
  fechaEmision: string | null;
  idioma: SoporteIdioma;
  urlOrigen: string | null;
  archivoNombre: string | null;
  archivoPath: string | null;
  confianza: SoporteConfianza;
  notas: string | null;
  /** Fecha en que se extrajo el texto del archivo local para el ChatBot (null = nunca
   * intentado, o no aplica: sin archivo, tipo no soportado, o confianza distinta de
   * CONFIRMADO). Ver src/lib/extraccion-texto.ts. */
  textoExtraidoEn: string | null;
  /** Fecha en que se calcularon los vectores de embedding sobre el texto extraido (null =
   * aun no aplica: requiere textoExtraidoEn). Ver src/lib/embeddings.ts. */
  embeddingsGeneradasEn: string | null;
  /** Id del Documento (normalmente en ingles) del que este es traduccion. null si este
   * documento no es traduccion de nada. Ver modulo Traducciones. */
  traduccionDeId: string | null;
  /** Estado de revision de la traduccion. Solo tiene sentido cuando traduccionDeId no es
   * null; para el resto de documentos queda null. */
  estadoTraduccion: SoporteEstadoTraduccion | null;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentoProducto {
  documentoId: string;
  productoId: string;
}

export interface Hallazgo {
  id: string;
  marcaId: string;
  productoId: string | null;
  tipo: SoporteHallazgoTipo;
  estado: SoporteHallazgoEstado;
  titulo: string;
  contenido: string;
  /** Tarea que genero este hallazgo al completarse (ver panel Tareas), si aplica. */
  tareaId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Pregunta {
  id: string;
  marcaId: string;
  prioridad: SoportePreguntaPrioridad;
  /** Tipo de pregunta. Las preguntas anteriores a este campo no lo tienen y cuentan como
   * GENERAL (ver tipoDePregunta en tipos.ts). */
  tipo?: SoportePreguntaTipo;
  /** Usuario a cargo de la pregunta (id de Usuario). La "Organizacion" que se muestra en la
   * UI ya no se guarda aqui: se consulta desde este usuario (ver getPreguntasDeMarca). */
  asignadoAUsuarioId: string | null;
  titulo: string;
  contenido: string;
  autor: string;
  respondedor: string | null;
  respuesta: string | null;
  estado: SoportePreguntaEstado;
  fechaCierre: string | null;
  /** Hilo de respuestas y contrapreguntas (de varias personas, internas o de la fabrica) hasta
   * que la pregunta se resuelve. "respuesta"/"respondedor" quedan como resumen del hilo para
   * el ChatBot y el reporte (ver src/lib/hilo.ts). Las preguntas anteriores al hilo no lo tienen:
   * su respuesta unica se lee como un primer mensaje (mensajesDe). */
  mensajes?: MensajePregunta[];
  /** Traducciones automaticas (Claude) guardadas por idioma de vista. Se generan bajo demanda
   * la primera vez que alguien ve la pregunta en ese idioma; "huella" identifica el texto
   * original traducido, asi que si el titulo/contenido/respuesta cambian queda desactualizada
   * y se regenera. Ver src/lib/traduccion-preguntas.ts. */
  traducciones?: Partial<Record<IdiomaVista, TraduccionPregunta>>;
  /** Enlace para que funcionarios de la fabrica respondan sin usuario ni contrasena
   * (/responder/<token>). Quien tenga el enlace puede ver la pregunta, responder y adjuntar
   * archivos; se revoca borrandolo. Ver src/lib/enlace-externo.ts. */
  enlaceExterno?: EnlaceExterno | null;
  createdAt: string;
  updatedAt: string;
}

/** Idiomas en los que se pueden ver las preguntas internas (icono de idioma del encabezado). */
export type IdiomaVista = "es" | "en" | "zh";

export type TipoMensajePregunta = "RESPUESTA" | "CONTRAPREGUNTA";

export interface MensajePregunta {
  id: string;
  tipo: TipoMensajePregunta;
  autor: string;
  /** INTERNO = usuario de la herramienta; EXTERNO = funcionario de la fabrica (enlace). */
  origen: "INTERNO" | "EXTERNO";
  texto: string;
  fecha: string;
}

export interface EnlaceExterno {
  token: string;
  creadoEn: string;
  creadoPor: string | null;
}

export interface TraduccionPregunta {
  titulo: string;
  contenido: string;
  respuesta: string | null;
  /** Texto traducido de cada mensaje del hilo, por id. */
  mensajes?: Record<string, string>;
  huella: string;
  generadaEn: string;
}

export interface PreguntaProducto {
  preguntaId: string;
  productoId: string;
}

export interface PreguntaDocumento {
  preguntaId: string;
  documentoId: string;
}

/** Un bloque de la respuesta de un instructivo, en el orden en que se muestra al cliente. */
export type BloqueInstructivo =
  | { tipo: "TEXTO"; texto: string }
  /** archivoPath se sirve por /api/archivos/<archivoPath>, igual que los documentos. */
  | { tipo: "IMAGEN"; archivoPath: string; archivoNombre: string; pie: string | null }
  | { tipo: "VIDEO"; youtubeId: string; pie: string | null };

/**
 * Registro de "Instructivos y Diagnostico de Fallas": una pregunta tipica de los clientes
 * (titulo) y su respuesta paso a paso (bloques de texto, imagenes y videos de YouTube). A
 * diferencia de Pregunta (soporte interno del equipo), esto es contenido pensado para el
 * cliente final y se publica en /ayuda/<marca>.
 */
export interface Instructivo {
  id: string;
  marcaId: string;
  tipo: SoporteInstructivoTipo;
  estado: SoporteInstructivoEstado;
  titulo: string;
  resumen: string | null;
  bloques: BloqueInstructivo[];
  /** Productos a los que aplica (ids de Producto de la misma marca). */
  productoIds: string[];
  /** Primera vez que paso a PUBLICADO (se conserva si luego vuelve a En elaboracion). */
  publicadoEn: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Tarea interna del equipo dentro de una marca (panel "Tareas"). */
export interface Tarea {
  id: string;
  marcaId: string;
  titulo: string;
  descripcion: string | null;
  /** Fecha de la tarea, "AAAA-MM-DD" (por defecto el dia en que se registra). */
  fecha: string;
  /** Fecha limite ("fecha para"), "AAAA-MM-DD"; null si no tiene. */
  fechaPara: string | null;
  prioridad: SoporteTareaPrioridad;
  estado: SoporteTareaEstado;
  /** Producto relacionado (id de Producto de la misma marca), opcional. */
  productoId: string | null;
  /** Usuario que creo/asigno la tarea: se toma de la sesion al crearla, no se elige a mano.
   * Opcional en el tipo porque las tareas creadas antes de este campo no lo tienen. */
  asignadoPorUsuarioId?: string | null;
  /** Usuario responsable (id de Usuario), elegido de la lista. */
  asignadoAUsuarioId?: string | null;
  /** Hallazgos encontrados al trabajar la tarea. Al completarla se copian a un Hallazgo de
   * tipo HALLAZGO (conocimiento confirmado que usa el ChatBot); ver sincronizarHallazgoDeTarea. */
  hallazgos?: string | null;
  /** Hallazgo generado por esta tarea (para actualizarlo en vez de duplicarlo). */
  hallazgoId?: string | null;
  /** Cuando paso a COMPLETADA (null si no lo esta). */
  completadaEn: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Una unidad reclamada en un ticket de garantia. */
export interface ItemGarantia {
  id: string;
  /** Producto del catalogo de la marca, si esta registrado. */
  productoId: string | null;
  /** Referencia tal como se reporta (se guarda aunque el producto no este en el catalogo). */
  referencia: string;
  serial: string;
  cantidad: number;
  /** Lote o fecha de fabricacion impresa en la unidad, si se conoce. */
  lote: string | null;
  /** Falla puntual de esta unidad (la descripcion general va en el ticket). */
  falla: string | null;
}

/** Entrada de la bitacora del ticket: cambio de estado (con su comentario) o comentario suelto. */
export interface EventoGarantia {
  id: string;
  fecha: string;
  autor: string;
  tipo: "ESTADO" | "COMENTARIO";
  estadoAnterior: SoporteGarantiaEstado | null;
  estadoNuevo: SoporteGarantiaEstado | null;
  /** Texto enriquecido (ver src/lib/texto-enriquecido.ts); puede ir vacio en un cambio de estado. */
  texto: string;
}

/** Ticket de garantia para trasladar al fabricante (pestana "Garantias" de cada marca). */
export interface Garantia {
  id: string;
  marcaId: string;
  /** Consecutivo legible, unico en toda la herramienta: GAR-AAAA-0001. */
  numero: string;
  titulo: string;
  estado: SoporteGarantiaEstado;
  prioridad: SoporteTareaPrioridad;
  clienteNombre: string;
  clienteNit: string | null;
  clienteContacto: string | null;
  clienteTelefono: string | null;
  clienteEmail: string | null;
  clienteCiudad: string | null;
  /** Obra o proyecto donde esta instalado el equipo. */
  proyecto: string | null;
  facturaVenta: string | null;
  /** "AAAA-MM-DD" */
  fechaCompra: string | null;
  fechaInstalacion: string | null;
  items: ItemGarantia[];
  /** Condicion de falla, en texto enriquecido (imagenes y enlaces a videos). */
  descripcionFalla: string;
  /** Pruebas y diagnostico hechos antes de escalar al fabricante (texto enriquecido). */
  diagnostico: string | null;
  /** Numero de RMA / caso que asigna el fabricante. */
  rmaFabricante: string | null;
  /** Cuando paso por primera vez a ENVIADA. */
  enviadaEn: string | null;
  /** Transportadora y guia del envio de las unidades al fabricante (o del reemplazo). */
  guiaEnvio: string | null;
  resolucion: SoporteGarantiaResolucion | null;
  resolucionNotas: string | null;
  /** Cuando el fabricante aprobo o rechazo. */
  resueltaEn: string | null;
  cerradaEn: string | null;
  asignadoAUsuarioId: string | null;
  creadoPorUsuarioId: string | null;
  eventos: EventoGarantia[];
  createdAt: string;
  updatedAt: string;
}

export interface Usuario {
  id: string;
  nombre: string;
  email: string | null;
  /** "salt:hash" (scrypt). Nunca se envia al cliente; ver queries.ts (getUsuarios lo omite). */
  passwordHash: string | null;
  organizacion: SoporteOrganizacion | null;
  /** Idioma en que la persona ve por defecto el contenido (preguntas internas). Sin definir =
   * español. Puede cambiarlo momentaneamente con las banderas del encabezado. */
  idioma?: IdiomaVista;
  createdAt: string;
  updatedAt: string;
}

/**
 * Contador acumulado de uso de la API de Claude desde el ChatBot. No es el saldo real de la
 * cuenta de Anthropic (eso no tiene endpoint publico, solo se ve en console.anthropic.com):
 * es un conteo propio de preguntas y tokens consumidos dentro de esta herramienta, para tener
 * una idea del consumo. Global (no por marca), se incrementa en cada respuesta exitosa.
 */
export interface UsoChatbot {
  totalPreguntas: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  /** Tokens de entrada facturados a precio reducido por venir de la cache de prompts de
   * Anthropic (catalogo de referencias + metadata de documentos, ver src/lib/chatbot.ts). */
  totalCacheReadTokens: number;
  /** Tokens de entrada facturados con el recargo de "escribir" la cache (la primera vez que
   * se arma, o cuando expira). Se distingue de totalInputTokens para poder ver si la cache
   * realmente se esta reutilizando entre preguntas. */
  totalCacheCreationTokens: number;
  actualizadoEn: string | null;
}

/** Una pregunta y su respuesta guardadas del ChatBot, para poder revisar el historial de
 * consultas mas tarde (antes solo vivia en memoria del navegador, se perdia al recargar la
 * pagina). Por marca, a diferencia de UsoChatbot que es global. */
export interface ConsultaChatbot {
  id: string;
  marcaId: string;
  pregunta: string;
  /** Texto completo tal como lo devolvio el modelo, incluida la seccion final de fuentes. */
  respuesta: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  createdAt: string;
}

export interface Db {
  marcas: Marca[];
  fuentes: Fuente[];
  productos: Producto[];
  compatibilidades: Compatibilidad[];
  documentos: Documento[];
  documentoProductos: DocumentoProducto[];
  hallazgos: Hallazgo[];
  preguntas: Pregunta[];
  preguntaProductos: PreguntaProducto[];
  preguntaDocumentos: PreguntaDocumento[];
  usuarios: Usuario[];
  usoChatbot: UsoChatbot;
  historialChatbot: ConsultaChatbot[];
  instructivos: Instructivo[];
  tareas: Tarea[];
  garantias: Garantia[];
}

function dbVacia(): Db {
  return {
    marcas: [],
    fuentes: [],
    productos: [],
    compatibilidades: [],
    documentos: [],
    documentoProductos: [],
    hallazgos: [],
    preguntas: [],
    preguntaProductos: [],
    preguntaDocumentos: [],
    usuarios: [],
    usoChatbot: { totalPreguntas: 0, totalInputTokens: 0, totalOutputTokens: 0, totalCacheReadTokens: 0, totalCacheCreationTokens: 0, actualizadoEn: null },
    historialChatbot: [],
    instructivos: [],
    tareas: [],
    garantias: [],
  };
}

/**
 * Rellena con arreglos vacios cualquier coleccion que no exista todavia en un
 * data/db.json escrito por una version anterior de la herramienta (migracion
 * hacia adelante sin script aparte). Evita que un campo faltante rompa un
 * .filter/.map/.sort en tiempo de ejecucion (ver el bug de hallazgos sin
 * "estado": la falta de esta normalizacion es la misma clase de error).
 */
function normalizarDb(parcial: Partial<Db>): Db {
  const vacia = dbVacia();
  return {
    marcas: parcial.marcas ?? vacia.marcas,
    fuentes: parcial.fuentes ?? vacia.fuentes,
    productos: parcial.productos ?? vacia.productos,
    compatibilidades: parcial.compatibilidades ?? vacia.compatibilidades,
    documentos: parcial.documentos ?? vacia.documentos,
    documentoProductos: parcial.documentoProductos ?? vacia.documentoProductos,
    hallazgos: parcial.hallazgos ?? vacia.hallazgos,
    preguntas: parcial.preguntas ?? vacia.preguntas,
    preguntaProductos: parcial.preguntaProductos ?? vacia.preguntaProductos,
    preguntaDocumentos: parcial.preguntaDocumentos ?? vacia.preguntaDocumentos,
    usuarios: parcial.usuarios ?? vacia.usuarios,
    // Merge campo a campo (no solo el objeto completo): un db.json escrito antes de agregar
    // totalCacheReadTokens/totalCacheCreationTokens tendria un usoChatbot sin esas llaves, y
    // sumarles encima daria NaN.
    usoChatbot: { ...vacia.usoChatbot, ...parcial.usoChatbot },
    historialChatbot: parcial.historialChatbot ?? vacia.historialChatbot,
    instructivos: parcial.instructivos ?? vacia.instructivos,
    tareas: parcial.tareas ?? vacia.tareas,
    garantias: parcial.garantias ?? vacia.garantias,
  };
}

async function asegurarCarpetas(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  await fs.mkdir(TEXTO_EXTRAIDO_DIR, { recursive: true });
  await fs.mkdir(EMBEDDINGS_DIR, { recursive: true });
}

const USAR_POSTGRES = !!process.env.POSTGRES_URL;

let pool: Pool | null = null;
function obtenerPool(): Pool {
  if (!pool) pool = new Pool({ connectionString: process.env.POSTGRES_URL });
  return pool;
}

async function asegurarTablaPostgres(): Promise<void> {
  await obtenerPool().query(
    `create table if not exists soporte_db (id smallint primary key, datos jsonb not null, actualizado_en timestamptz not null default now())`,
  );
}

/** Lee la fila unica. Si no existe todavia, la crea vacia. */
export async function leerDb(): Promise<Db> {
  if (USAR_POSTGRES) {
    await asegurarTablaPostgres();
    const { rows } = await obtenerPool().query<{ datos: Partial<Db> }>("select datos from soporte_db where id = 1");
    if (rows.length === 0) {
      const vacia = dbVacia();
      await escribirDb(vacia);
      return vacia;
    }
    return normalizarDb(rows[0].datos);
  }

  await asegurarCarpetas();
  try {
    const raw = await fs.readFile(DB_PATH, "utf8");
    return normalizarDb(JSON.parse(raw) as Partial<Db>);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      const vacia = dbVacia();
      await escribirDb(vacia);
      return vacia;
    }
    throw error;
  }
}

/**
 * Escribe la fila/archivo completo. En modo disco, un simple mutex en
 * memoria evita que dos escrituras concurrentes se pisen (suficiente para un
 * solo usuario local). En modo Postgres esto no aplica -- usar mutarDb, que
 * toma un lock de fila real valido entre invocaciones serverless distintas.
 */
let colaEscritura: Promise<void> = Promise.resolve();

export async function escribirDb(db: Db): Promise<void> {
  if (USAR_POSTGRES) {
    await asegurarTablaPostgres();
    await obtenerPool().query(
      `insert into soporte_db (id, datos, actualizado_en) values (1, $1, now())
       on conflict (id) do update set datos = $1, actualizado_en = now()`,
      [JSON.stringify(db)],
    );
    return;
  }

  await asegurarCarpetas();
  colaEscritura = colaEscritura.then(async () => {
    const tmp = DB_PATH + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
    await renombrarConReintento(tmp, DB_PATH);
  });
  await colaEscritura;
}

/**
 * data/ vive dentro de una carpeta sincronizada por OneDrive, que a veces retiene un lock breve
 * sobre db.json mientras lo sube/escanea -- eso hace que fs.rename() falle con EPERM aunque no
 * haya ningun otro proceso nuestro escribiendo (colaEscritura ya serializa esas escrituras). Es
 * transitorio: un par de reintentos cortos alcanza. Se nota mas con rafagas de escrituras
 * seguidas (ej. una carga masiva de documentos), pero en teoria puede pasar con cualquier guardado.
 */
async function renombrarConReintento(tmp: string, destino: string, intento = 1): Promise<void> {
  try {
    await fs.rename(tmp, destino);
  } catch (error) {
    const esEPERM = (error as NodeJS.ErrnoException).code === "EPERM";
    if (!esEPERM || intento >= 5) throw error;
    await new Promise((resolve) => setTimeout(resolve, 100 * intento));
    await renombrarConReintento(tmp, destino, intento + 1);
  }
}

/**
 * Lee, aplica una mutacion y escribe. Devuelve lo que la mutacion retorne.
 * En modo Postgres, todo ocurre dentro de una transaccion con "select ... for
 * update": el lock de fila bloquea a cualquier otra invocacion que tambien
 * quiera mutar hasta que esta termine, evitando que dos escrituras
 * concurrentes (llamadas serverless distintas, sin memoria compartida) se
 * pisen -- el rol que jugaba colaEscritura en modo disco.
 */
export async function mutarDb<T>(fn: (db: Db) => T | Promise<T>): Promise<T> {
  if (USAR_POSTGRES) {
    await asegurarTablaPostgres();
    const cliente = await obtenerPool().connect();
    try {
      await cliente.query("begin");
      const { rows } = await cliente.query<{ datos: Partial<Db> }>("select datos from soporte_db where id = 1 for update");
      const db = rows.length > 0 ? normalizarDb(rows[0].datos) : dbVacia();
      const resultado = await fn(db);
      await cliente.query(
        `insert into soporte_db (id, datos, actualizado_en) values (1, $1, now())
         on conflict (id) do update set datos = $1, actualizado_en = now()`,
        [JSON.stringify(db)],
      );
      await cliente.query("commit");
      return resultado;
    } catch (error) {
      await cliente.query("rollback").catch(() => {});
      throw error;
    } finally {
      cliente.release();
    }
  }

  const db = await leerDb();
  const resultado = await fn(db);
  await escribirDb(db);
  return resultado;
}

export function nuevoId(): string {
  return randomUUID();
}

export function ahora(): string {
  return new Date().toISOString();
}
