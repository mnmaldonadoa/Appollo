package ec.appollo.app

import org.json.JSONArray
import org.json.JSONObject

const val GRUPO = "CapacitorStorage"
const val CLAVE = "appollo.hoy"
const val EXTRA_RUTA = "ec.appollo.app.RUTA"

private const val TEXTO_VIEJO = "Abre Appollo para ver tus tareas"

/** Pipa del widget: una imagen por estado (pipa_*.png, generadas con tools/gen_pipa_widget.py). */
enum class EstadoPipa { NORMAL, ALERTA, DESCANSO, BUSCA }

/**
 * Una tarea de la lista: `gravedad` es "rojo" (urgente), "ambar" (pide atención) o null.
 * `corto` es la frase breve que arma la app para el widget («Tomar temperatura»); `icono`, la clave de escena de la actividad.
 */
data class TareaWidget(val titulo: String, val gravedad: String?, val corto: String? = null, val icono: String? = null) {
    val urgente: Boolean get() = gravedad == "rojo"
    val atencion: Boolean get() = gravedad == "ambar"
    /** Lo que se lee en la fila: la frase corta o, si el resumen no la trae, el título. */
    val texto: String get() = if (!corto.isNullOrBlank()) corto else titulo
    /** Lo que dice el lector de pantalla: lo urgente y la prioridad también se dicen con palabras, no solo con color y número. */
    fun descripcion(posicion: Int): String = "Prioridad $posicion. " + (if (urgente) "Urgente. " else "") + texto
}

data class VistaWidget(
    val cifra: String?,
    val etiqueta: String,
    val titulo: String?,
    val urgente: Boolean,
    val tareas: List<TareaWidget> = emptyList(),
    val pipa: EstadoPipa = EstadoPipa.BUSCA
)

/** Cuántas tareas lleva la lista (la app manda hasta 12). El widget enseña tantas como quepan en su tamaño; el resto se desliza. */
const val MAX_TAREAS = 12

/** Lo que muestra el widget, a partir del JSON de resumenHoy y de la fecha local de hoy (yyyy-MM-dd). */
fun vistaWidget(json: String?, hoy: String): VistaWidget {
    val viejo = VistaWidget(null, TEXTO_VIEJO, null, false, emptyList(), EstadoPipa.BUSCA)
    if (json == null) return viejo
    try {
        val r = JSONObject(json)
        if (r.optInt("v", 0) != 1 || r.optString("fecha", "") != hoy) return viejo
        if (r.optBoolean("sinLotes", false)) return VistaWidget(null, "Sin lotes activos", null, false, emptyList(), EstadoPipa.BUSCA)
        val n = r.optInt("pendientes", 0)
        if (n <= 0) return VistaWidget(null, "Listo por hoy", null, false, emptyList(), EstadoPipa.DESCANSO)
        val p = r.optJSONObject("protagonista")
        val urgente = p != null && p.optString("gravedad", "") == "rojo"
        val base = if (p != null && !p.isNull("titulo")) p.optString("titulo", "") else ""
        val titulo = if (base.isEmpty()) null else if (urgente) "Urgente · $base" else base
        val cifra = if (n > 99) "99+" else n.toString()
        val etiqueta = if (n == 1) "tarea pendiente" else "tareas pendientes"
        // Lista por importancia: la arma la app (resumenHoy: lo urgente primero). Con un resumen sin lista, va solo la protagonista.
        var tareas = tareasDe(r.optJSONArray("tareas"))
        if (tareas.isEmpty() && base.isNotEmpty()) tareas = listOf(TareaWidget(base, if (urgente) "rojo" else p?.optString("gravedad", "")?.takeIf { it == "ambar" }))
        // Por si la lista llegara desordenada: lo urgente siempre primero, luego lo que pide atención (el orden de la app se respeta dentro de cada grupo).
        tareas = tareas.withIndex().sortedWith(compareBy({ rango(it.value) }, { it.index })).map { it.value }.take(MAX_TAREAS)
        val hayUrgente = r.optInt("urgentes", 0) > 0 || tareas.any { it.urgente }
        return VistaWidget(cifra, etiqueta, titulo, urgente, tareas, if (hayUrgente) EstadoPipa.ALERTA else EstadoPipa.NORMAL)
    } catch (e: Exception) {
        return viejo
    }
}

private fun rango(t: TareaWidget): Int = if (t.urgente) 0 else if (t.atencion) 1 else 2

private fun tareasDe(a: JSONArray?): List<TareaWidget> {
    if (a == null) return emptyList()
    val out = ArrayList<TareaWidget>()
    for (i in 0 until a.length()) {
        val o = a.optJSONObject(i) ?: continue
        val t = if (o.isNull("titulo")) "" else o.optString("titulo", "")
        if (t.isEmpty()) continue
        val g = if (o.isNull("gravedad")) null else o.optString("gravedad", "")
        val corto = if (o.isNull("corto")) null else o.optString("corto", "").trim().ifEmpty { null }
        val icono = if (o.isNull("icono")) null else o.optString("icono", "").trim().ifEmpty { null }
        out.add(TareaWidget(t, if (g == "rojo" || g == "ambar") g else null, corto, icono))
    }
    return out
}

/** Script que lleva la app a Hoy; cualquier otra ruta se ignora. */
fun jsParaRuta(ruta: String?): String? =
    if (ruta == "#/hoy") "if(location.hash!=='#/hoy')location.hash='#/hoy'" else null
