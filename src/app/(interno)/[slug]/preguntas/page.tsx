import Link from "next/link";
import { getDocumentosDeMarca, getMarcaPorSlug, getPreguntasDeMarca, getReferenciasDeMarca, getUsuarios } from "@/lib/queries";
import { idiomaDeLaPeticion } from "@/lib/idioma-servidor";
import { textoTraducido } from "@/lib/hilo";
import { requiereTraduccion, traduccionVigente } from "@/lib/traduccion-preguntas";
import { PREGUNTA_ESTADO_VALUES, PREGUNTA_ESTADOS, PREGUNTA_PRIORIDAD_VALUES, PREGUNTA_PRIORIDADES, PREGUNTA_TIPO_VALUES, PREGUNTA_TIPOS } from "@/lib/tipos";
import type { SoportePreguntaEstado, SoportePreguntaPrioridad, SoportePreguntaTipo } from "@/lib/db";
import PreguntasManager, { NuevaPreguntaForm } from "./preguntas-manager";

export default async function PreguntasPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ prioridad?: string; tipo?: string; estado?: string; asignadoAUsuarioId?: string; referencia?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const marca = await getMarcaPorSlug(slug);
  if (!marca) return null;

  const prioridadFiltro = sp.prioridad && PREGUNTA_PRIORIDAD_VALUES.includes(sp.prioridad as SoportePreguntaPrioridad) ? (sp.prioridad as SoportePreguntaPrioridad) : undefined;
  const tipoFiltro = sp.tipo && PREGUNTA_TIPO_VALUES.includes(sp.tipo as SoportePreguntaTipo) ? (sp.tipo as SoportePreguntaTipo) : undefined;
  const estadoFiltro = sp.estado && PREGUNTA_ESTADO_VALUES.includes(sp.estado as SoportePreguntaEstado) ? (sp.estado as SoportePreguntaEstado) : undefined;
  const asignadoFiltro = sp.asignadoAUsuarioId || undefined;

  const [preguntas, referencias, usuarios, documentos] = await Promise.all([
    getPreguntasDeMarca(marca.id, { prioridad: prioridadFiltro, tipo: tipoFiltro, estado: estadoFiltro, asignadoAUsuarioId: asignadoFiltro }),
    getReferenciasDeMarca(marca.id),
    getUsuarios(),
    getDocumentosDeMarca(marca.id),
  ]);

  const { idioma } = await idiomaDeLaPeticion();
  // "vista": la traduccion vigente al idioma elegido (o null = se muestra el original). Las
  // traducciones guardadas de otros idiomas no viajan al navegador.
  const preguntasFiltradas = (sp.referencia ? preguntas.filter((p) => p.productos.some((r) => r.referencia === sp.referencia)) : preguntas).map(
    ({ traducciones: _traducciones, ...p }) => {
      const t = traduccionVigente({ ...p, traducciones: _traducciones }, idioma);
      const mensajes: Record<string, string> = {};
      for (const m of p.mensajes) {
        const traducido = textoTraducido(t, m);
        if (traducido) mensajes[m.id] = traducido;
      }
      return { ...p, vista: t ? { titulo: t.titulo, contenido: t.contenido, mensajes } : null };
    },
  );
  const pendientesTraduccion = preguntasFiltradas
    .filter((p) => !p.vista && requiereTraduccion(p, idioma))
    .map((p) => p.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <form className="flex flex-wrap items-end gap-3" action={`/${slug}/preguntas`}>
          <div>
            <label className="block text-xs text-zinc-500 dark:text-zinc-400">Prioridad</label>
            <select name="prioridad" defaultValue={prioridadFiltro ?? ""} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50">
              <option value="">Todas</option>
              {PREGUNTA_PRIORIDAD_VALUES.map((p) => (
                <option key={p} value={p}>
                  {PREGUNTA_PRIORIDADES[p]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-500 dark:text-zinc-400">Tipo</label>
            <select name="tipo" defaultValue={tipoFiltro ?? ""} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50">
              <option value="">Todos</option>
              {PREGUNTA_TIPO_VALUES.map((t) => (
                <option key={t} value={t}>
                  {PREGUNTA_TIPOS[t]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-500 dark:text-zinc-400">Estado</label>
            <select name="estado" defaultValue={estadoFiltro ?? ""} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50">
              <option value="">Todos</option>
              {PREGUNTA_ESTADO_VALUES.map((e) => (
                <option key={e} value={e}>
                  {PREGUNTA_ESTADOS[e]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-zinc-500 dark:text-zinc-400">Asignado a</label>
            <select name="asignadoAUsuarioId" defaultValue={asignadoFiltro ?? ""} className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-900 outline-none focus:border-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-50">
              <option value="">Todos</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="rounded-full border border-zinc-300 px-4 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
            Filtrar
          </button>
          {(prioridadFiltro || tipoFiltro || estadoFiltro || asignadoFiltro || sp.referencia) && (
            <Link href={`/${slug}/preguntas`} className="text-sm text-zinc-500 underline hover:text-zinc-900 dark:hover:text-zinc-50">
              Limpiar
            </Link>
          )}
          {sp.referencia && (
            <span className="text-sm text-zinc-500 dark:text-zinc-400">
              Filtrando por producto: <span className="font-medium">{sp.referencia}</span>
            </span>
          )}
        </form>
        <div className="flex items-center gap-3">
          <a
            href={`/reporte/${slug}/preguntas${(() => {
              // Mismos filtros que la lista: el reporte trae exactamente las preguntas que se ven.
              const qs = new URLSearchParams();
              if (prioridadFiltro) qs.set("prioridad", prioridadFiltro);
              if (tipoFiltro) qs.set("tipo", tipoFiltro);
              if (estadoFiltro) qs.set("estado", estadoFiltro);
              if (asignadoFiltro) qs.set("asignadoAUsuarioId", asignadoFiltro);
              if (sp.referencia) qs.set("referencia", sp.referencia);
              return qs.size ? `?${qs}` : "";
            })()}`}
            target="_blank"
            rel="noopener"
            className="rounded-full border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            Generar reporte (PDF)
          </a>
          <NuevaPreguntaForm marcaId={marca.id} referencias={referencias} usuarios={usuarios} documentos={documentos} />
        </div>
      </div>

      <PreguntasManager
        marcaId={marca.id}
        preguntas={preguntasFiltradas}
        referencias={referencias}
        usuarios={usuarios}
        documentos={documentos}
        slug={slug}
        idioma={idioma}
        pendientesTraduccion={pendientesTraduccion}
      />
    </div>
  );
}
