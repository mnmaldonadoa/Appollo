package ec.appollo.app

import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import android.widget.RemoteViewsService

/** Rellena la lista del widget: una fila por tarea (número de prioridad, ícono de la actividad y frase corta). */
class WidgetHoyServicio : RemoteViewsService() {
    override fun onGetViewFactory(intent: Intent): RemoteViewsFactory = Fabrica(applicationContext)

    companion object {
        /** Para las pruebas instrumentadas: la fábrica de filas sin pasar por el sistema. */
        internal fun fabrica(ctx: Context): RemoteViewsService.RemoteViewsFactory = Fabrica(ctx)
    }

    private class Fabrica(private val ctx: Context) : RemoteViewsFactory {
        private var tareas: List<TareaWidget> = emptyList()

        // Se carga ya al crear la fábrica: si el sistema pide las filas antes de avisar que cambió el dato (pasa al actualizar la app con el widget puesto), la lista no queda vacía.
        override fun onCreate() { tareas = WidgetHoy.cargarVista(ctx).tareas }
        override fun onDataSetChanged() { tareas = WidgetHoy.cargarVista(ctx).tareas }
        override fun onDestroy() { tareas = emptyList() }
        override fun getCount(): Int = tareas.size

        override fun getViewAt(position: Int): RemoteViews {
            val t = tareas.getOrNull(position) ?: return RemoteViews(ctx.packageName, R.layout.widget_fila)
            val n = position + 1
            val fila = RemoteViews(ctx.packageName, R.layout.widget_fila)
            fila.setImageViewResource(R.id.fila_num, IconosWidget.numero(n, t.urgente, t.atencion))
            fila.setImageViewResource(R.id.fila_icono, IconosWidget.icono(t.icono))
            fila.setTextViewText(R.id.fila_texto, t.texto)
            fila.setTextColor(R.id.fila_texto, ctx.getColor(if (t.urgente) R.color.widget_alerta else R.color.widget_texto))
            fila.setContentDescription(R.id.fila_raiz, t.descripcion(n))
            fila.setOnClickFillInIntent(R.id.fila_raiz, Intent())
            return fila
        }

        override fun getLoadingView(): RemoteViews? = null
        override fun getViewTypeCount(): Int = 1
        override fun getItemId(position: Int): Long = position.toLong()
        override fun hasStableIds(): Boolean = false
    }
}
