package ec.appollo.app

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class WidgetHoy : AppWidgetProvider() {
    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        val views = armar(context)
        for (id in appWidgetIds) appWidgetManager.updateAppWidget(id, views)
    }

    companion object {
        fun actualizarTodos(ctx: Context) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, WidgetHoy::class.java))
            if (ids.isEmpty()) return
            val views = armar(ctx)
            for (id in ids) mgr.updateAppWidget(id, views)
        }

        private fun armar(ctx: Context): RemoteViews {
            val json = ctx.getSharedPreferences(GRUPO, Context.MODE_PRIVATE).getString(CLAVE, null)
            val hoy = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
            val vista = vistaWidget(json, hoy)
            val views = RemoteViews(ctx.packageName, R.layout.widget_hoy)
            if (vista.cifra == null) {
                views.setViewVisibility(R.id.widget_cifra, View.GONE)
            } else {
                views.setViewVisibility(R.id.widget_cifra, View.VISIBLE)
                views.setTextViewText(R.id.widget_cifra, vista.cifra)
            }
            views.setTextViewText(R.id.widget_etiqueta, vista.etiqueta)
            if (vista.titulo == null) {
                views.setViewVisibility(R.id.widget_titulo, View.GONE)
            } else {
                views.setViewVisibility(R.id.widget_titulo, View.VISIBLE)
                views.setTextViewText(R.id.widget_titulo, vista.titulo)
                val color = ctx.getColor(if (vista.urgente) R.color.widget_alerta else R.color.widget_texto)
                views.setTextColor(R.id.widget_titulo, color)
            }
            val intent = Intent(ctx, MainActivity::class.java)
                .putExtra(EXTRA_RUTA, "#/hoy")
                .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
            val pi = PendingIntent.getActivity(ctx, 0, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            views.setOnClickPendingIntent(R.id.widget_raiz, pi)
            return views
        }
    }
}
