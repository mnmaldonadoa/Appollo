package ec.appollo.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class WidgetHoy : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        for (id in appWidgetIds) appWidgetManager.updateAppWidget(id, armar(context, id))
        appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_lista)
    }

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) actualizarTodos(context) else super.onReceive(context, intent)
    }

    companion object {
        fun actualizarTodos(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, WidgetHoy::class.java))
            if (ids.isEmpty()) return
            for (id in ids) mgr.updateAppWidget(id, armar(ctx, id))
            mgr.notifyAppWidgetViewDataChanged(ids, R.id.widget_lista)
        }

        /** Lo que muestra el widget hoy, a partir del resumen que la app dejó guardado. */
        fun cargarVista(ctx: Context): VistaWidget {
            val json = ctx.getSharedPreferences(GRUPO, Context.MODE_PRIVATE).getString(CLAVE, null)
            val hoy = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            return vistaWidget(json, hoy)
        }

        internal fun armar(ctx: Context, idWidget: Int): RemoteViews {
            val vista = cargarVista(ctx)
            val views = RemoteViews(ctx.packageName, R.layout.widget_hoy)
            if (vista.cifra == null) {
                views.setViewVisibility(R.id.widget_cifra, View.GONE)
            } else {
                views.setViewVisibility(R.id.widget_cifra, View.VISIBLE)
                views.setTextViewText(R.id.widget_cifra, vista.cifra)
            }
            views.setTextViewText(R.id.widget_etiqueta, vista.etiqueta)
            views.setImageViewResource(R.id.widget_pipa, when (vista.pipa) {
                EstadoPipa.NORMAL -> R.drawable.pipa_normal
                EstadoPipa.ALERTA -> R.drawable.pipa_alerta
                EstadoPipa.DESCANSO -> R.drawable.pipa_descanso
                EstadoPipa.BUSCA -> R.drawable.pipa_busca
            })
            // La lista (de más a menos importante, lo urgente primero) es una colección: la rellena WidgetHoyServicio y se ven tantas filas como quepan.
            val adaptador = Intent(ctx, WidgetHoyServicio::class.java)
                .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, idWidget)
            adaptador.data = Uri.parse(adaptador.toUri(Intent.URI_INTENT_SCHEME))
            views.setRemoteAdapter(R.id.widget_lista, adaptador)

            val intent = Intent(ctx, MainActivity::class.java)
                .putExtra(EXTRA_RUTA, "#/hoy")
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
            val pi = PendingIntent.getActivity(ctx, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            views.setOnClickPendingIntent(R.id.widget_raiz, pi)
            views.setPendingIntentTemplate(R.id.widget_lista, pi)   // tocar una fila abre Hoy (cada fila lleva un fill-in vacío)
            return views
        }
    }
}
