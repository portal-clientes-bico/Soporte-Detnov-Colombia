"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { getDocumentosDeMarca, getPreguntasDeMarca, getReferenciasDeMarca, getUsuarios } from "@/lib/queries";
import {
  ARCHIVO_MAX_BYTES,
  DOCUMENTO_TIPO_VALUES,
  DOCUMENTO_TIPOS,
  ORGANIZACIONES,
  ORGANIZACION_VALUES,
  PREGUNTA_ESTADOS,
  PREGUNTA_ESTADO_VALUES,
  PREGUNTA_PRIORIDADES,
  PREGUNTA_PRIORIDAD_VALUES,
  PREGUNTA_TIPOS,
  PREGUNTA_TIPO_VALUES,
  tipoDePregunta,
} from "@/lib/tipos";
import { nombreUsuarioActual } from "@/lib/usuario-actual";
import type { IdiomaVista, MensajePregunta } from "@/lib/db";
import HiloMensajes from "../../../hilo-mensajes";
import EditorTexto from "../../../editor-texto";
import TextoEnriquecido from "../../../texto-enriquecido";
import { TEXTOS_PREGUNTA } from "@/lib/idioma";
import EnlaceFabrica from "./enlace-fabrica";

/** Textos de la pregunta traducidos al idioma de vista (null = se muestra el original). */
type VistaPregunta = { titulo: string; contenido: string; mensajes: Record<string, string> };
type Pregunta = Omit<Awaited<ReturnType<typeof getPreguntasDeMarca>>[number], "traducciones"> & { vista: VistaPregunta | null };
type Textos = (typeof TEXTOS_PREGUNTA)[IdiomaVista];
type Referencia = Awaited<ReturnType<typeof getReferenciasDeMarca>>[number];
type Usuario = Awaited<ReturnType<typeof getUsuarios>>[number];
type DocumentoItem = Awaited<ReturnType<typeof getDocumentosDeMarca>>[number];

const inputClass =
  "w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50";

const prioridadBadge: Record<string, string> = {
  CRITICA: "bg-red-200 font-medium text-red-900 dark:bg-red-800/60 dark:text-red-200",
  ALTA: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  MEDIA: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  BAJA: "bg-zinc-200 text-zinc-800 dark:bg-zinc-700 dark:text-zinc-200",
};

/** Mismo criterio de tonos que estadoBadge en traducciones-manager.tsx: gris para un borrador
 * (todavia no esta lista para el equipo), azul mientras esta abierta, zinc oscuro una vez
 * cerrada. */
/** Incongruencia de documentacion resalta en violeta; General va neutro. */
const tipoBadge: Record<string, string> = {
  GENERAL: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
  INCONGRUENCIA_DOCUMENTACION: "bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300",
};

const estadoBadge: Record<string, string> = {
  BORRADOR: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400",
  ABIERTA: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
  CERRADA: "bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300",
};

/** Color de fondo/borde de la ficha de la pregunta segun su prioridad -- tonos muy tenues
 * (rojo/naranja/amarillo) para que se note la prioridad de un vistazo sin que el color grite
 * mas que el contenido. Critico usa un rojo un punto mas intenso que Alta. */
const prioridadCardClass: Record<string, string> = {
  CRITICA: "border-red-300 bg-red-200/70 dark:border-red-800/60 dark:bg-red-950/40",
  ALTA: "border-red-200 bg-red-100/70 dark:border-red-900/40 dark:bg-red-950/20",
  MEDIA: "border-orange-200 bg-orange-100/70 dark:border-orange-900/40 dark:bg-orange-950/20",
  BAJA: "border-yellow-200 bg-yellow-100/70 dark:border-yellow-900/40 dark:bg-yellow-950/20",
};

/** Color "negro" para los chevrons desplegables: negro sobre fondo claro, blanco sobre
 * fondo oscuro (el mismo patron que el texto principal de la app). */
const CHEVRON_CLASS = "inline-block shrink-0 text-zinc-900 transition-transform group-open:rotate-90 dark:text-zinc-50";

/** El glifo unicode "▶" se renderiza en algunos navegadores/fuentes con su propio color de
 * emoji, ignorando el CSS "color" -- por eso se veia azul aunque CHEVRON_CLASS pida negro. Un
 * SVG con fill="currentColor" si respeta el color de texto heredado. */
function Chevron() {
  return (
    <svg viewBox="0 0 16 16" width="10" height="10" fill="currentColor" aria-hidden="true">
      <path d="M5 3l6 5-6 5V3z" />
    </svg>
  );
}

const organizacionBadge: Record<string, string> = {
  DISTRIBUIDOR: "bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300",
  DETNOV: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300",
  MAPLE_ARMOR: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300",
};
const SIN_ASIGNAR_BADGE = "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400";

function SelectorReferencias({
  referencias,
  seleccionadas,
  onToggle,
}: {
  referencias: Referencia[];
  seleccionadas: string[];
  onToggle: (id: string) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const q = busqueda.trim().toLowerCase();
  const filtradas = q
    ? referencias.filter((r) => r.referencia.toLowerCase().includes(q) || r.nombre.toLowerCase().includes(q) || (r.descripcion ?? "").toLowerCase().includes(q))
    : referencias;

  return (
    <div className="flex flex-col gap-1.5">
      <input
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar producto..."
        className={inputClass}
      />
      <div className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
        {filtradas.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sin coincidencias.</p>
        ) : (
          filtradas.map((r) => (
            <label key={r.id} className="flex items-start gap-1.5 text-xs text-zinc-700 dark:text-zinc-300" title={r.descripcion ?? undefined}>
              <input type="checkbox" checked={seleccionadas.includes(r.id)} onChange={() => onToggle(r.id)} className="mt-0.5 shrink-0" />
              <span className="min-w-0">
                <span className="font-medium">{r.referencia}</span> <span className="text-zinc-500 dark:text-zinc-400">— {r.nombre}</span>
                {r.descripcion && <span className="block truncate text-zinc-500 dark:text-zinc-400">{r.descripcion}</span>}
              </span>
            </label>
          ))
        )}
      </div>
    </div>
  );
}

function VincularReferenciaBuscador({ referenciasDisponibles, onVincular, loading }: { referenciasDisponibles: Referencia[]; onVincular: (id: string) => void; loading: boolean }) {
  const [open, setOpen] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const q = busqueda.trim().toLowerCase();
  const filtradas = q
    ? referenciasDisponibles.filter((r) => r.referencia.toLowerCase().includes(q) || r.nombre.toLowerCase().includes(q) || (r.descripcion ?? "").toLowerCase().includes(q))
    : referenciasDisponibles;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="rounded-full border border-dashed border-zinc-300 px-2 py-0.5 text-xs text-zinc-500 hover:border-zinc-500 hover:text-zinc-900 dark:border-zinc-700 dark:hover:text-zinc-50">
        + vincular producto
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar producto..."
          className="w-40 rounded-lg border border-zinc-300 px-2 py-1 text-xs text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
        />
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setBusqueda("");
          }}
          className="text-xs text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-50"
        >
          Cerrar
        </button>
      </div>
      <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
        {filtradas.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sin coincidencias.</p>
        ) : (
          filtradas.slice(0, 60).map((r) => (
            <button
              key={r.id}
              type="button"
              disabled={loading}
              onClick={() => {
                onVincular(r.id);
                setBusqueda("");
              }}
              title={r.descripcion ?? undefined}
              className="flex flex-col items-start rounded-lg bg-zinc-100 px-2 py-1 text-left text-xs text-zinc-700 hover:bg-zinc-200 disabled:opacity-60 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              <span className="font-medium">{r.referencia}</span>
              {r.descripcion && <span className="w-full truncate text-zinc-500 dark:text-zinc-400">{r.descripcion}</span>}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function documentoMatch(d: DocumentoItem, q: string): boolean {
  return d.titulo.toLowerCase().includes(q) || (d.codigo ?? "").toLowerCase().includes(q) || (d.notas ?? "").toLowerCase().includes(q);
}

function SelectorDocumentos({
  documentos,
  seleccionados,
  onToggle,
}: {
  documentos: DocumentoItem[];
  seleccionados: string[];
  onToggle: (id: string) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const q = busqueda.trim().toLowerCase();
  const filtrados = q ? documentos.filter((d) => documentoMatch(d, q)) : documentos;

  return (
    <div className="flex flex-col gap-1.5">
      <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar documento..." className={inputClass} />
      <div className="flex max-h-48 flex-col gap-1 overflow-y-auto rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
        {filtrados.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sin coincidencias.</p>
        ) : (
          filtrados.map((d) => (
            <label key={d.id} className="flex items-start gap-1.5 text-xs text-zinc-700 dark:text-zinc-300" title={d.notas ?? undefined}>
              <input type="checkbox" checked={seleccionados.includes(d.id)} onChange={() => onToggle(d.id)} className="mt-0.5 shrink-0" />
              <span className="min-w-0">
                <span className="font-medium">{d.titulo}</span>
                <span className="block truncate text-zinc-500 dark:text-zinc-400">
                  {[DOCUMENTO_TIPOS[d.tipo], d.codigo].filter(Boolean).join(" · ")}
                </span>
              </span>
            </label>
          ))
        )}
      </div>
    </div>
  );
}

function VincularDocumentoBuscador({ documentosDisponibles, onVincular, loading }: { documentosDisponibles: DocumentoItem[]; onVincular: (id: string) => void; loading: boolean }) {
  const [open, setOpen] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const q = busqueda.trim().toLowerCase();
  const filtrados = q ? documentosDisponibles.filter((d) => documentoMatch(d, q)) : documentosDisponibles;

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-start text-xs text-zinc-500 underline hover:text-zinc-900 dark:hover:text-zinc-50">
        + vincular documento existente
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar documento..."
          className="w-40 rounded-lg border border-zinc-300 px-2 py-1 text-xs text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50"
        />
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setBusqueda("");
          }}
          className="text-xs text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-50"
        >
          Cerrar
        </button>
      </div>
      <div className="flex max-h-40 flex-col gap-1 overflow-y-auto">
        {filtrados.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sin coincidencias.</p>
        ) : (
          filtrados.slice(0, 60).map((d) => (
            <button
              key={d.id}
              type="button"
              disabled={loading}
              onClick={() => {
                onVincular(d.id);
                setBusqueda("");
              }}
              title={d.notas ?? undefined}
              className="flex flex-col items-start rounded-lg bg-zinc-100 px-2 py-1 text-left text-xs text-zinc-700 hover:bg-zinc-200 disabled:opacity-60 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              <span className="font-medium">{d.titulo}</span>
              <span className="w-full truncate text-zinc-500 dark:text-zinc-400">{[DOCUMENTO_TIPOS[d.tipo], d.codigo].filter(Boolean).join(" · ")}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

function archivoUrl(archivoPath: string | null): string | null {
  return archivoPath ? `/api/archivos/${archivoPath}` : null;
}

function formatFechaHora(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short" });
}

function valoresIniciales() {
  return { prioridad: "MEDIA", tipo: "GENERAL", asignadoAUsuarioId: "", titulo: "", contenido: "", autor: "" };
}

function CamposPregunta({
  valores,
  onChange,
  usuarios,
  mostrarEstado,
}: {
  valores: { prioridad: string; tipo: string; asignadoAUsuarioId: string; titulo: string; contenido: string; autor: string; estado?: string };
  onChange: (campo: string, valor: string) => void;
  usuarios: Usuario[];
  /** El estado solo se puede cambiar desde el formulario de edicion de una pregunta existente
   * -- al crear una nueva, siempre arranca en "Abierta" (ver POST /api/preguntas). */
  mostrarEstado?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className={`grid grid-cols-1 gap-3 ${mostrarEstado ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
        {mostrarEstado && (
          <div>
            <label className="block text-sm text-zinc-600 dark:text-zinc-400">Estado</label>
            <select value={valores.estado} onChange={(e) => onChange("estado", e.target.value)} className={inputClass}>
              {PREGUNTA_ESTADO_VALUES.map((e) => (
                <option key={e} value={e}>
                  {PREGUNTA_ESTADOS[e]}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="block text-sm text-zinc-600 dark:text-zinc-400">Prioridad</label>
          <select value={valores.prioridad} onChange={(e) => onChange("prioridad", e.target.value)} className={inputClass}>
            {PREGUNTA_PRIORIDAD_VALUES.map((p) => (
              <option key={p} value={p}>
                {PREGUNTA_PRIORIDADES[p]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-zinc-600 dark:text-zinc-400">Tipo de pregunta</label>
          <select value={valores.tipo} onChange={(e) => onChange("tipo", e.target.value)} className={inputClass}>
            {PREGUNTA_TIPO_VALUES.map((t) => (
              <option key={t} value={t}>
                {PREGUNTA_TIPOS[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-zinc-600 dark:text-zinc-400">Asignado a</label>
          <select value={valores.asignadoAUsuarioId} onChange={(e) => onChange("asignadoAUsuarioId", e.target.value)} className={inputClass}>
            <option value="">Sin asignar</option>
            {usuarios.map((u) => (
              <option key={u.id} value={u.id}>
                {u.nombre}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm text-zinc-600 dark:text-zinc-400">Quien pregunta</label>
          <input value={valores.autor} onChange={(e) => onChange("autor", e.target.value)} required minLength={1} className={inputClass} />
        </div>
      </div>
      <div>
        <label className="block text-sm text-zinc-600 dark:text-zinc-400">Titulo</label>
        <input value={valores.titulo} onChange={(e) => onChange("titulo", e.target.value)} required minLength={3} className={inputClass} />
      </div>
      <div>
        <label className="block text-sm text-zinc-600 dark:text-zinc-400">Pregunta</label>
        <EditorTexto value={valores.contenido} onChange={(v) => onChange("contenido", v)} required rows={3} className={inputClass} />
      </div>
    </div>
  );
}

export function NuevaPreguntaForm({
  marcaId,
  referencias,
  usuarios,
  documentos,
  documentoFijo,
  triggerLabel = "+ Nueva pregunta",
}: {
  marcaId: string;
  referencias: Referencia[];
  usuarios: Usuario[];
  documentos: DocumentoItem[];
  /** Cuando se abre esta pregunta desde un documento puntual (ver DocumentoCard en
   * documentos-manager.tsx), queda preseleccionado y ya no hace falta mostrar el selector
   * completo de documentos -- la pregunta se crea directamente asociada a este. */
  documentoFijo?: DocumentoItem;
  triggerLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [valores, setValores] = useState(valoresIniciales());
  const [productos, setProductos] = useState<string[]>([]);
  const [documentosSeleccionados, setDocumentosSeleccionados] = useState<string[]>(documentoFijo ? [documentoFijo.id] : []);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const nombre = nombreUsuarioActual();
    if (nombre) setValores((prev) => (prev.autor ? prev : { ...prev, autor: nombre }));
  }, []);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300">
        {triggerLabel}
      </button>
    );
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/preguntas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marcaId, ...valores, productos, documentos: documentosSeleccionados }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "No se pudo crear la pregunta");
      return;
    }
    setValores(valoresIniciales());
    setProductos([]);
    setDocumentosSeleccionados(documentoFijo ? [documentoFijo.id] : []);
    setOpen(false);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <p className="font-medium">Nueva pregunta</p>
      <CamposPregunta valores={valores} onChange={(c, v) => setValores((prev) => ({ ...prev, [c]: v }))} usuarios={usuarios} />
      {referencias.length > 0 && (
        <div>
          <p className="mb-1 text-sm text-zinc-600 dark:text-zinc-400">Productos relacionados</p>
          <SelectorReferencias
            referencias={referencias}
            seleccionadas={productos}
            onToggle={(id) => setProductos((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))}
          />
        </div>
      )}
      {documentoFijo ? (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Se asociará al documento <span className="font-medium text-zinc-900 dark:text-zinc-50">{documentoFijo.titulo}</span>.
        </p>
      ) : (
        documentos.length > 0 && (
          <div>
            <p className="mb-1 text-sm text-zinc-600 dark:text-zinc-400">Documentos relacionados</p>
            <SelectorDocumentos
              documentos={documentos}
              seleccionados={documentosSeleccionados}
              onToggle={(id) => setDocumentosSeleccionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))}
            />
          </div>
        )
      )}
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex gap-3">
        <button type="submit" disabled={loading} className="self-start rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300">
          {loading ? "Creando..." : "Crear pregunta"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="self-start text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50">
          Cancelar
        </button>
      </div>
    </form>
  );
}

function HiloPanel({ pregunta, vista, textos, locale }: { pregunta: Pregunta; vista: VistaPregunta | null; textos: Textos; locale: string }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<"RESPUESTA" | "CONTRAPREGUNTA">("RESPUESTA");
  const [texto, setTexto] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abierta = pregunta.estado !== "CERRADA";

  async function publicar() {
    if (texto.trim().length < 2) return setError("Escribe el mensaje.");
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}/mensajes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tipo, texto }),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) return setError(data.error ?? "No se pudo publicar el mensaje");
    setTexto("");
    setTipo("RESPUESTA");
    router.refresh();
  }

  async function borrar(m: MensajePregunta) {
    if (!confirm(`¿Borrar el mensaje de ${m.autor}?`)) return;
    const res = await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}/mensajes/${encodeURIComponent(m.id)}`, { method: "DELETE" });
    if (!res.ok) return setError("No se pudo borrar el mensaje");
    router.refresh();
  }

  async function declararResuelta() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: "CERRADA" }),
    });
    setLoading(false);
    if (!res.ok) return setError("No se pudo cerrar la pregunta");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
          {textos.hiloTitulo} ({pregunta.mensajes.length})
        </p>
        {pregunta.estado === "ABIERTA" && pregunta.mensajes.length > 0 && (
          <button
            type="button"
            onClick={declararResuelta}
            disabled={loading}
            className="rounded-full bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60 dark:bg-emerald-700 dark:hover:bg-emerald-600"
          >
            {loading ? "Cerrando..." : "Declarar Resuelta"}
          </button>
        )}
      </div>
      <HiloMensajes
        mensajes={pregunta.mensajes}
        textos={textos.hilo}
        traducido={vista ? (m) => vista.mensajes[m.id] ?? null : undefined}
        locale={locale}
        onBorrar={borrar}
      />
      {abierta && (
        <div className="flex flex-col gap-2 rounded-lg border border-dashed border-zinc-300 p-3 dark:border-zinc-700">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-medium text-zinc-500 dark:text-zinc-400">Agregar al hilo como</span>
            <label className="flex items-center gap-1">
              <input type="radio" checked={tipo === "RESPUESTA"} onChange={() => setTipo("RESPUESTA")} /> Respuesta
            </label>
            <label className="flex items-center gap-1">
              <input type="radio" checked={tipo === "CONTRAPREGUNTA"} onChange={() => setTipo("CONTRAPREGUNTA")} /> Contrapregunta
            </label>
          </div>
          <EditorTexto
            value={texto}
            onChange={setTexto}
            placeholder={tipo === "RESPUESTA" ? "Escribe la respuesta..." : "Escribe la contrapregunta o la información que hace falta..."}
            rows={2}
            className={inputClass}
          />
          <button type="button" onClick={publicar} disabled={loading} className="self-start rounded-full bg-zinc-900 px-3 py-1 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300">
            {loading ? "Publicando..." : `Publicar ${tipo === "RESPUESTA" ? "respuesta" : "contrapregunta"}`}
          </button>
        </div>
      )}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function ArchivosPanel({ pregunta, documentosDisponibles }: { pregunta: Pregunta; documentosDisponibles: DocumentoItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState("OTRO");
  const [titulo, setTitulo] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!archivo) {
      setError("Selecciona un archivo");
      return;
    }
    if (archivo.size > ARCHIVO_MAX_BYTES) {
      setError(`El archivo supera el maximo de ${ARCHIVO_MAX_BYTES / (1024 * 1024)}MB.`);
      return;
    }
    setLoading(true);
    setError(null);
    const formData = new FormData();
    formData.set("tipo", tipo);
    formData.set("titulo", titulo || archivo.name);
    formData.set("file", archivo);
    const res = await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}/archivos`, { method: "POST", body: formData });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "No se pudo subir el archivo");
      return;
    }
    setTipo("OTRO");
    setTitulo("");
    setArchivo(null);
    setInputKey((k) => k + 1);
    setOpen(false);
    router.refresh();
  }

  async function handleDesvincular(documentoId: string) {
    await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}/archivos/${encodeURIComponent(documentoId)}`, { method: "DELETE" });
    router.refresh();
  }

  async function handleVincularExistente(documentoId: string) {
    setLoading(true);
    await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}/documentos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documentoId }),
    });
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      {pregunta.archivos.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {pregunta.archivos.map((a) => {
            const url = archivoUrl(a.archivoPath);
            return (
              <li key={a.id} className="flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {url ? (
                  <a href={url} target="_blank" rel="noopener noreferrer" className="underline hover:text-zinc-900 dark:hover:text-zinc-50">
                    {a.titulo}
                  </a>
                ) : (
                  a.titulo
                )}
                <button type="button" onClick={() => handleDesvincular(a.id)} className="text-zinc-400 hover:text-red-600 dark:hover:text-red-400" title="Quitar de esta pregunta (el archivo sigue en la biblioteca)">
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!open ? (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setOpen(true)} className="self-start text-xs text-zinc-500 underline hover:text-zinc-900 dark:hover:text-zinc-50">
            + Adjuntar archivo a la biblioteca
          </button>
          {documentosDisponibles.length > 0 && <VincularDocumentoBuscador documentosDisponibles={documentosDisponibles} onVincular={handleVincularExistente} loading={loading} />}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-2 dark:border-zinc-800">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select value={tipo} onChange={(e) => setTipo(e.target.value)} className={inputClass}>
              {DOCUMENTO_TIPO_VALUES.map((t) => (
                <option key={t} value={t}>
                  {DOCUMENTO_TIPOS[t]}
                </option>
              ))}
            </select>
            <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Titulo del archivo" className={inputClass} />
          </div>
          <input key={inputKey} type="file" onChange={(e) => setArchivo(e.target.files?.[0] ?? null)} className="block w-full text-xs text-zinc-600 file:mr-3 file:rounded-full file:border-0 file:bg-zinc-100 file:px-3 file:py-1 file:text-xs file:font-medium hover:file:bg-zinc-200 dark:text-zinc-400 dark:file:bg-zinc-800 dark:hover:file:bg-zinc-700" />
          {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="self-start rounded-full bg-zinc-900 px-3 py-1 text-xs font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300">
              {loading ? "Subiendo..." : "Subir a la biblioteca"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="self-start text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50">
              Cancelar
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

function PreguntaCard({
  pregunta,
  referencias,
  usuarios,
  documentos,
  idioma,
  traduciendo,
  onTraducir,
}: {
  pregunta: Pregunta;
  referencias: Referencia[];
  usuarios: Usuario[];
  documentos: DocumentoItem[];
  idioma: IdiomaVista;
  traduciendo: boolean;
  onTraducir: (id: string) => void;
}) {
  const router = useRouter();
  const [editando, setEditando] = useState(false);
  const [verOriginal, setVerOriginal] = useState(false);
  const textos = TEXTOS_PREGUNTA[idioma];
  const vista = pregunta.vista && !verOriginal ? pregunta.vista : null;
  const [valores, setValores] = useState({
    estado: pregunta.estado,
    prioridad: pregunta.prioridad,
    tipo: tipoDePregunta(pregunta) as string,
    asignadoAUsuarioId: pregunta.asignadoAUsuarioId ?? "",
    titulo: pregunta.titulo,
    contenido: pregunta.contenido,
    autor: pregunta.autor,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const referenciasDisponibles = referencias.filter((r) => !pregunta.productos.some((v) => v.id === r.id));
  const documentosDisponibles = documentos.filter((d) => !pregunta.archivos.some((a) => a.id === d.id));

  async function handleSave() {
    setLoading(true);
    setError(null);
    const res = await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(valores),
    });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "No se pudo guardar");
      return;
    }
    setEditando(false);
    router.refresh();
  }

/** Accion rapida de la tarjeta (fuera del formulario de edicion): Borrador -> Publicar,
   * Abierta -> Cerrar, Cerrada -> Reabrir (vuelve a Abierta, no a Borrador). Cualquier otra
   * transicion (ej. volver una pregunta a Borrador) se hace desde "Editar". */
  async function avanzarEstado() {
    setLoading(true);
    const nuevoEstado = pregunta.estado === "BORRADOR" ? "ABIERTA" : pregunta.estado === "ABIERTA" ? "CERRADA" : "ABIERTA";
    await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: nuevoEstado }),
    });
    setLoading(false);
    router.refresh();
  }

  async function handleDelete() {
    if (!confirm(`¿Borrar la pregunta "${pregunta.titulo}"?`)) return;
    setLoading(true);
    const res = await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}`, { method: "DELETE" });
    setLoading(false);
    if (!res.ok) {
      setError("No se pudo borrar la pregunta");
      return;
    }
    router.refresh();
  }

  async function handleVincular(productoId: string) {
    setLoading(true);
    await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}/productos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productoId }),
    });
    setLoading(false);
    router.refresh();
  }

  async function handleDesvincular(productoId: string) {
    setLoading(true);
    await fetch(`/api/preguntas/${encodeURIComponent(pregunta.id)}/productos/${encodeURIComponent(productoId)}`, { method: "DELETE" });
    setLoading(false);
    router.refresh();
  }

  if (editando) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
        <CamposPregunta valores={valores} onChange={(c, v) => setValores((prev) => ({ ...prev, [c]: v }))} usuarios={usuarios} mostrarEstado />

        <div>
          <p className="mb-1 text-sm text-zinc-600 dark:text-zinc-400">Productos relacionados</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {pregunta.productos.map((r) => (
              <span key={r.id} className="flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {r.referencia}
                <button type="button" onClick={() => handleDesvincular(r.id)} disabled={loading} className="text-zinc-400 hover:text-red-600 dark:hover:text-red-400">
                  ×
                </button>
              </span>
            ))}
            {referenciasDisponibles.length > 0 && <VincularReferenciaBuscador referenciasDisponibles={referenciasDisponibles} onVincular={handleVincular} loading={loading} />}
          </div>
        </div>

        <div>
          <p className="mb-1 text-sm text-zinc-600 dark:text-zinc-400">Documentos relacionados</p>
          <ArchivosPanel pregunta={pregunta} documentosDisponibles={documentosDisponibles} />
        </div>

        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={handleSave} disabled={loading} className="self-start rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 disabled:opacity-60 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300">
            {loading ? "Guardando..." : "Guardar"}
          </button>
          <button type="button" onClick={() => setEditando(false)} className="self-start text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-50">
            Cancelar
          </button>
        </div>
      </div>
    );
  }

  return (
    <details
      className={`group rounded-xl border ${prioridadCardClass[pregunta.prioridad]} ${pregunta.estado === "CERRADA" ? "opacity-70" : pregunta.estado === "BORRADOR" ? "border-dashed opacity-90" : ""}`}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 select-none marker:content-none">
        <span className={CHEVRON_CLASS}><Chevron /></span>
        <p className="font-medium">{vista?.titulo ?? pregunta.titulo}</p>
      </summary>

      <div className="flex flex-col gap-3 px-4 pb-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2 py-0.5 text-xs ${prioridadBadge[pregunta.prioridad]}`}>
                {textos.prioridad} {textos.prioridades[pregunta.prioridad]}
              </span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${estadoBadge[pregunta.estado]}`}>{textos.estados[pregunta.estado]}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs ${tipoBadge[tipoDePregunta(pregunta)]}`}>{textos.tipos[tipoDePregunta(pregunta)]}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${pregunta.organizacion ? organizacionBadge[pregunta.organizacion] : SIN_ASIGNAR_BADGE}`}
                title="Se consulta a partir del usuario asignado (campo 'Asignado a')"
              >
                {pregunta.organizacion ? ORGANIZACIONES[pregunta.organizacion] : "Sin organizacion"}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              {textos.pregunto} {pregunta.autor} · {formatFechaHora(pregunta.createdAt)}
              {pregunta.fechaCierre ? ` · ${textos.cerrada} ${formatFechaHora(pregunta.fechaCierre)}` : ""}
              {pregunta.asignadoNombre ? ` · ${textos.asignadoA} ${pregunta.asignadoNombre}` : ""}
            </p>
            {pregunta.vista ? (
              <p className="mt-1 flex items-center gap-2 text-xs text-sky-700 dark:text-sky-400">
                <span>🌐 {verOriginal ? textos.verOriginal : textos.traduccionAutomatica}</span>
                <button type="button" onClick={() => setVerOriginal((v) => !v)} className="underline hover:text-sky-900 dark:hover:text-sky-200">
                  {verOriginal ? textos.verTraduccion : textos.verOriginal}
                </button>
              </p>
            ) : idioma === "es" ? (
              <button
                type="button"
                onClick={() => onTraducir(pregunta.id)}
                disabled={traduciendo}
                className="mt-1 text-xs text-zinc-500 underline hover:text-zinc-900 disabled:opacity-60 dark:hover:text-zinc-50"
                title="Para preguntas o respuestas escritas en otro idioma (p. ej. inglés)"
              >
                🌐 {textos.traducirAlEspanol}
              </button>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs">
            <button type="button" onClick={avanzarEstado} disabled={loading} className="text-zinc-500 underline hover:text-zinc-900 disabled:opacity-60 dark:hover:text-zinc-50">
              {pregunta.estado === "BORRADOR" ? "Publicar" : pregunta.estado === "ABIERTA" ? "Cerrar pregunta" : "Reabrir"}
            </button>
            <button type="button" onClick={() => setEditando(true)} className="text-zinc-500 underline hover:text-zinc-900 dark:hover:text-zinc-50">
              Editar
            </button>
            <button type="button" onClick={handleDelete} disabled={loading} className="text-red-600 underline hover:text-red-800 disabled:opacity-60 dark:text-red-400">
              Borrar
            </button>
          </div>
        </div>

        <TextoEnriquecido texto={vista?.contenido ?? pregunta.contenido} className="text-sm text-zinc-700 dark:text-zinc-300" />

        <HiloPanel pregunta={pregunta} vista={vista} textos={textos} locale={idioma === "zh" ? "zh-CN" : idioma === "en" ? "en-US" : "es-CO"} />

        <div className="flex flex-wrap items-center gap-1.5">
          {pregunta.productos.map((r) => (
            <span key={r.id} className="flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
              {r.referencia}
              <button type="button" onClick={() => handleDesvincular(r.id)} disabled={loading} className="text-zinc-400 hover:text-red-600 dark:hover:text-red-400">
                ×
              </button>
            </span>
          ))}
          {referenciasDisponibles.length > 0 && <VincularReferenciaBuscador referenciasDisponibles={referenciasDisponibles} onVincular={handleVincular} loading={loading} />}
        </div>

        <ArchivosPanel pregunta={pregunta} documentosDisponibles={documentosDisponibles} />

        <EnlaceFabrica preguntaId={pregunta.id} titulo={pregunta.titulo} estado={pregunta.estado} enlace={pregunta.enlaceExterno} />

        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </details>
  );
}

const ORDEN_ORGANIZACION: Record<string, number> = Object.fromEntries(ORGANIZACION_VALUES.map((o, i) => [o, i]));
function ordenOrganizacion(org: string | null): number {
  if (!org) return ORGANIZACION_VALUES.length; // "Sin organizacion" al final
  return ORDEN_ORGANIZACION[org] ?? ORGANIZACION_VALUES.length;
}
function labelOrganizacion(org: string | null): string {
  return org ? ORGANIZACIONES[org as keyof typeof ORGANIZACIONES] : "Sin organización";
}

/** Agrupa por Organizacion (calculada desde el usuario asignado) y, dentro de cada una, por
 * la persona asignada -- misma logica de agrupamiento desplegable que Referencias
 * (Generacion -> Familia) y Documentos. */
function agruparPreguntas(preguntas: Pregunta[]): Map<string | null, Map<string | null, Pregunta[]>> {
  const porOrganizacion = new Map<string | null, Map<string | null, Pregunta[]>>();
  for (const p of preguntas) {
    if (!porOrganizacion.has(p.organizacion)) porOrganizacion.set(p.organizacion, new Map());
    const porAsignado = porOrganizacion.get(p.organizacion)!;
    if (!porAsignado.has(p.asignadoNombre)) porAsignado.set(p.asignadoNombre, []);
    porAsignado.get(p.asignadoNombre)!.push(p);
  }
  return porOrganizacion;
}

const LOTE_TRADUCCION = 20;

export default function PreguntasManager({
  preguntas,
  referencias,
  usuarios,
  documentos,
  idioma,
  pendientesTraduccion,
}: {
  marcaId: string;
  preguntas: Pregunta[];
  referencias: Referencia[];
  usuarios: Usuario[];
  documentos: DocumentoItem[];
  slug: string;
  idioma: IdiomaVista;
  /** Preguntas sin traduccion vigente al idioma de vista: se traducen al cargar la pagina. */
  pendientesTraduccion: string[];
}) {
  const router = useRouter();
  const textos = TEXTOS_PREGUNTA[idioma];
  const [traduciendo, setTraduciendo] = useState(false);
  const [errorTraduccion, setErrorTraduccion] = useState<string | null>(null);
  // Lo ya intentado no se reintenta solo (si la API falla no queda en un ciclo de recargas).
  const intentadas = useRef(new Set<string>());

  async function traducir(ids: string[]) {
    setTraduciendo(true);
    setErrorTraduccion(null);
    let algunaTraducida = false;
    for (let i = 0; i < ids.length; i += LOTE_TRADUCCION) {
      const res = await fetch("/api/preguntas/traducir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idioma, ids: ids.slice(i, i + LOTE_TRADUCCION) }),
      }).catch(() => null);
      const data = (await res?.json().catch(() => ({}))) ?? {};
      if (res?.ok && data.traducidas > 0) algunaTraducida = true;
      if (!res?.ok || data.errores?.length) setErrorTraduccion(`${textos.errorTraduccion}: ${data.error ?? data.errores?.[0] ?? ""}`);
    }
    setTraduciendo(false);
    if (algunaTraducida) router.refresh();
  }

  useEffect(() => {
    const nuevas = pendientesTraduccion.filter((id) => !intentadas.current.has(`${idioma}:${id}`));
    if (nuevas.length === 0) return;
    nuevas.forEach((id) => intentadas.current.add(`${idioma}:${id}`));
    void traducir(nuevas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idioma, pendientesTraduccion.join(",")]);

  const porOrganizacion = agruparPreguntas(preguntas);
  const organizacionesOrdenadas = [...porOrganizacion.keys()].sort((a, b) => ordenOrganizacion(a) - ordenOrganizacion(b));

  return (
    <div className="flex flex-col gap-4">
      {traduciendo && <p className="text-sm text-sky-700 dark:text-sky-400">🌐 {textos.traduciendo}</p>}
      {errorTraduccion && <p className="text-sm text-red-600 dark:text-red-400">{errorTraduccion}</p>}
      {preguntas.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Ninguna pregunta coincide con el filtro.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {organizacionesOrdenadas.map((org) => {
            const porAsignado = porOrganizacion.get(org)!;
            const asignadosOrdenados = [...porAsignado.keys()].sort((a, b) => {
              if (a === b) return 0;
              if (a === null) return 1; // "Sin asignar" al final
              if (b === null) return -1;
              return a.localeCompare(b);
            });
            const totalOrganizacion = [...porAsignado.values()].reduce((sum, arr) => sum + arr.length, 0);
            return (
              <details key={org ?? "sin-organizacion"} open className="group rounded-xl border border-zinc-200 bg-zinc-50/50 dark:border-zinc-800 dark:bg-zinc-900/20">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-xl px-4 py-3 select-none marker:content-none">
                  <span className="flex items-center gap-2 text-base font-semibold">
                    <span className={CHEVRON_CLASS}><Chevron /></span>
                    {labelOrganizacion(org)}
                  </span>
                  <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">{totalOrganizacion}</span>
                </summary>
                <div className="flex flex-col gap-3 p-4 pt-0">
                  {asignadosOrdenados.map((asignado) => {
                    const items = porAsignado.get(asignado)!;
                    return (
                      <details key={asignado ?? "sin-asignar"} open className="group rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 py-2 select-none marker:content-none">
                          <span className="flex items-center gap-2 text-sm font-medium">
                            <span className={CHEVRON_CLASS}><Chevron /></span>
                            {asignado ?? "Sin asignar"}
                          </span>
                          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{items.length}</span>
                        </summary>
                        <div className="flex flex-col gap-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
                          {items.map((p) => (
                            <PreguntaCard
                              key={p.id}
                              pregunta={p}
                              referencias={referencias}
                              usuarios={usuarios}
                              documentos={documentos}
                              idioma={idioma}
                              traduciendo={traduciendo}
                              onTraducir={(id) => void traducir([id])}
                            />
                          ))}
                        </div>
                      </details>
                    );
                  })}
                </div>
              </details>
            );
          })}
        </div>
      )}
    </div>
  );
}
