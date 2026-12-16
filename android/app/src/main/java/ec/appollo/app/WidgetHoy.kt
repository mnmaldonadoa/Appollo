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

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) actualizarTodos(context) else super.onReceive(context, intent)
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
            views.setImageViewResource(R.id.widget_pipa, when (vista.pipa) {
                EstadoPipa.NORMAL -> R.drawable.pipa_normal
                EstadoPipa.ALERTA -> R.drawable.pipa_alerta
                EstadoPipa.DESCANSO -> R.drawable.pipa_descanso
                EstadoPipa.BUSCA -> R.drawable.pipa_busca
            })
            // La lista, de más a menos importante: lo urgente primero (número rojo y la palabra «Urgente»), luego lo que pide atención.
            val filas = intArrayOf(R.id.widget_f1, R.id.widget_f2, R.id.widget_f3)
            val numeros = intArrayOf(R.id.widget_n1, R.id.widget_n2, R.id.widget_n3)
            val textos = intArrayOf(R.id.widget_t1, R.id.widget_t2, R.id.widget_t3)
            for (i in filas.indices) {
                val t = vista.tareas.getOrNull(i)
                if (t == null) { views.setViewVisibility(filas[i], View.GONE); continue }
                views.setViewVisibility(filas[i], View.VISIBLE)
                views.setTextViewText(numeros[i], (i + 1).toString())
                views.setTextViewText(textos[i], t.texto)
                views.setInt(numeros[i], "setBackgroundResource",
                    if (t.urgente) R.drawable.widget_num_urgente else if (t.atencion) R.drawable.widget_num_atencion else R.drawable.widget_num_normal)
                views.setTextColor(numeros[i], ctx.getColor(if (t.urgente) R.color.widget_sobre_primario else if (t.atencion) R.color.widget_sobre_ambar else R.color.widget_texto))
                views.setTextColor(textos[i], ctx.getColor(if (t.urgente) R.color.widget_alerta else R.color.widget_texto))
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
