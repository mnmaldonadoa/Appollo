package ec.appollo.app

import org.json.JSONObject

const val GRUPO = "CapacitorStorage"
const val CLAVE = "appollo.hoy"
const val EXTRA_RUTA = "ec.appollo.app.RUTA"

private const val TEXTO_VIEJO = "Abre Appollo para ver tus tareas"

data class VistaWidget(val cifra: String?, val etiqueta: String, val titulo: String?, val urgente: Boolean)

/** Lo que muestra el widget, a partir del JSON de resumenHoy y de la fecha local de hoy (yyyy-MM-dd). */
fun vistaWidget(json: String?, hoy: String): VistaWidget {
    val viejo = VistaWidget(null, TEXTO_VIEJO, null, false)
    if (json == null) return viejo
    try {
        val r = JSONObject(json)
        if (r.optInt("v", 0) != 1 || r.optString("fecha", "") != hoy) return viejo
        if (r.optBoolean("sinLotes", false)) return VistaWidget(null, "Sin lotes activos", null, false)
        val n = r.optInt("pendientes", 0)
        if (n <= 0) return VistaWidget(null, "Listo por hoy", null, false)
        val p = r.optJSONObject("protagonista")
        val urgente = p != null && p.optString("gravedad", "") == "rojo"
        val base = if (p != null && !p.isNull("titulo")) p.optString("titulo", "") else ""
        val titulo = if (base.isEmpty()) null else if (urgente) "Urgente · $base" else base
        val cifra = if (n > 99) "99+" else n.toString()
        val etiqueta = if (n == 1) "tarea pendiente" else "tareas pendientes"
        return VistaWidget(cifra, etiqueta, titulo, urgente)
    } catch (e: Exception) {
        return viejo
    }
}

/** Script que lleva la app a Hoy; cualquier otra ruta se ignora. */
fun jsParaRuta(ruta: String?): String? =
    if (ruta == "#/hoy") "if(location.hash!=='#/hoy')location.hash='#/hoy'" else null
