package ec.appollo.app

import android.Manifest
import android.appwidget.AppWidgetHost
import android.appwidget.AppWidgetHostView
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.os.Build
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.ListView
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Infla el widget de verdad, en un emulador, por los dos caminos que usa Android:
 *  1) RemoteViews.apply (lo que hace el launcher con cada actualización y con cada fila de la lista);
 *  2) un AppWidgetHost real: enlaza el widget, el sistema lo carga y se comprueba que NO salió el aviso «Problema al cargar el widget».
 */
@RunWith(AndroidJUnit4::class)
class WidgetInfladoTest {
    private val inst = InstrumentationRegistry.getInstrumentation()
    private val ctx: Context = inst.targetContext
    private val hoy = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private fun tareas(n: Int) = (1..n).joinToString(",", "[", "]") { i ->
        val g = if (i <= 2) "\"rojo\"" else if (i == 3) "\"ambar\"" else "null"
        val iconos = listOf("al-mortalidad", "san-vacuna", "al-inventario", "man-temperatura", "reg-mortalidad", "man-limpieza", "icono-que-no-existe")
        """{"titulo":"Tarea larga número $i con mucho detalle que no cabe","corto":"Frase corta $i","icono":"${iconos[(i - 1) % iconos.size]}","gravedad":$g}"""
    }

    private fun guardar(pendientes: Int, tareas: String) {
        val json = """{"v":1,"fecha":"$hoy","generado":"2026-12-16T12:00:00.000Z","sinLotes":false,"pendientes":$pendientes,"urgentes":2,"total":$pendientes,"protagonista":null,"tareas":$tareas,"momentos":{"manana":0,"mediodia":0,"tarde":0},"todoHecho":false}"""
        assertTrue(ctx.getSharedPreferences(GRUPO, Context.MODE_PRIVATE).edit().putString(CLAVE, json).commit())
    }

    @Before fun limpiar() {
        ctx.getSharedPreferences(GRUPO, Context.MODE_PRIVATE).edit().clear().commit()
    }

    private fun <T> enHiloPrincipal(f: () -> T): T {
        var r: Result<T>? = null
        inst.runOnMainSync { r = runCatching(f) }
        return r!!.getOrThrow()
    }

    private fun aplicar(rv: android.widget.RemoteViews): View = enHiloPrincipal { rv.apply(ctx, FrameLayout(ctx)) }

    @Test fun inflaElWidgetConTareasYConResumenViejo() {
        for (json in listOf(null, "esto no es json")) {
            val e = ctx.getSharedPreferences(GRUPO, Context.MODE_PRIVATE).edit()
            if (json == null) e.clear() else e.putString(CLAVE, json)
            e.commit()
            val v = aplicar(WidgetHoy.armar(ctx, 1))
            assertNotNull(v.findViewById<ListView>(R.id.widget_lista))
        }
        guardar(12, tareas(12))
        val v = aplicar(WidgetHoy.armar(ctx, 1))
        assertNotNull("lista", v.findViewById<ListView>(R.id.widget_lista))
        assertEquals("12", v.findViewById<TextView>(R.id.widget_cifra).text.toString())
        assertNotNull("Pipa", v.findViewById<ImageView>(R.id.widget_pipa).drawable)
    }

    @Test fun inflaCadaFilaConNumeroIconoYTexto() {
        guardar(12, tareas(12))
        val fabrica = WidgetHoyServicio.fabrica(ctx)
        fabrica.onDataSetChanged()
        assertEquals(12, fabrica.count)
        for (i in 0 until fabrica.count) {
            val fila = aplicar(fabrica.getViewAt(i))
            assertNotNull("número de la fila $i", fila.findViewById<ImageView>(R.id.fila_num).drawable)
            assertNotNull("ícono de la fila $i", fila.findViewById<ImageView>(R.id.fila_icono).drawable)
            assertEquals("Frase corta ${i + 1}", fila.findViewById<TextView>(R.id.fila_texto).text.toString())
        }
    }

    @Test fun laListaTieneFilasDesdeQueSeCreaLaFabrica() {
        // Sin esperar a onDataSetChanged: así la pide el sistema cuando enlaza la lista tras actualizar la app.
        guardar(12, tareas(12))
        val fabrica = WidgetHoyServicio.fabrica(ctx)
        fabrica.onCreate()
        assertEquals(12, fabrica.count)
    }

    @Test fun todasLasImagenesDeLasFilasSeDecodifican() {
        // Cada ícono de actividad y cada insignia se abre como imagen (un PNG roto o demasiado grande rompería la fila).
        val claves = listOf("man-agua", "man-registros", "al-mortalidad", "reg-mortalidad", "san-vacuna", "man-temperatura", "man-limpieza", "man-recoger-huevos")
        for (k in claves) assertNotNull(k, ctx.getDrawable(IconosWidget.icono(k)))
        for (n in 1..IconosWidget.MAX_NUMERO + 2) for (u in listOf(true, false)) assertNotNull(ctx.getDrawable(IconosWidget.numero(n, u, !u)))
    }

    @Test fun elSistemaCargaElWidgetSinElAvisoDeProblema() {
        // UiAutomation.adoptShellPermissionIdentity (necesario para enlazar el widget sin el selector del launcher) existe desde Android 10 (API 29):
        // en Android 9 (API 28) la llamada lanza NoSuchMethodError. Solo ahí se salta; en 29 o más la prueba corre completa (el CI la cubre en 31, 34 y 36).
        assumeTrue("requiere Android 10 o más", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        guardar(12, tareas(12))
        val ua = inst.uiAutomation
        ua.adoptShellPermissionIdentity(Manifest.permission.BIND_APPWIDGET)
        val mgr = AppWidgetManager.getInstance(ctx)
        val host = AppWidgetHost(ctx, 4242)
        var id = -1
        try {
            id = host.allocateAppWidgetId()
            val proveedor = ComponentName(ctx, WidgetHoy::class.java)
            assertTrue("bindAppWidgetIdIfAllowed", mgr.bindAppWidgetIdIfAllowed(id, proveedor))
            val info = mgr.getAppWidgetInfo(id)
            assertNotNull("info del proveedor (widget_hoy_info.xml)", info)
            // el proveedor manda su dibujo, igual que en el teléfono
            mgr.updateAppWidget(id, WidgetHoy.armar(ctx, id))
            mgr.notifyAppWidgetViewDataChanged(intArrayOf(id), R.id.widget_lista)
            host.startListening()
            val vista = enHiloPrincipal { host.createView(ctx, id, info) as AppWidgetHostView }
            val medida = View.MeasureSpec.makeMeasureSpec(900, View.MeasureSpec.EXACTLY)
            var lista: ListView? = null
            val limite = System.currentTimeMillis() + 15000
            while (System.currentTimeMillis() < limite && lista == null) {
                enHiloPrincipal {
                    vista.measure(medida, View.MeasureSpec.makeMeasureSpec(1200, View.MeasureSpec.EXACTLY))
                    vista.layout(0, 0, vista.measuredWidth, vista.measuredHeight)
                    lista = vista.findViewById(R.id.widget_lista)
                }
                if (lista == null) Thread.sleep(250)
            }
            val arbol = enHiloPrincipal { describir(vista, 0) }
            assertNotNull("el sistema no cargó el widget (probable «Problema al cargar el widget»). Árbol de vistas:\n$arbol", lista)
            // Con las 12 tareas, la lista del sistema pide el adaptador y llega a tener filas
            val limite2 = System.currentTimeMillis() + 15000
            var filas = 0
            while (System.currentTimeMillis() < limite2 && filas == 0) {
                enHiloPrincipal {
                    vista.measure(medida, View.MeasureSpec.makeMeasureSpec(1200, View.MeasureSpec.EXACTLY))
                    vista.layout(0, 0, vista.measuredWidth, vista.measuredHeight)
                    filas = lista!!.count
                }
                if (filas == 0) Thread.sleep(250)
            }
            assertTrue("la lista del widget quedó vacía (filas=$filas). Árbol:\n${enHiloPrincipal { describir(vista, 0) }}", filas > 0)
        } finally {
            if (id != -1) host.deleteAppWidgetId(id)
            host.stopListening()
            ua.dropShellPermissionIdentity()
        }
    }

    private fun describir(v: View, nivel: Int): String {
        val nombre = v.javaClass.simpleName + (if (v is TextView) " «" + v.text + "»" else "") + (if (v.id != View.NO_ID) " #" + runCatching { v.resources.getResourceEntryName(v.id) }.getOrDefault(v.id.toString()) else "")
        val sb = StringBuilder("  ".repeat(nivel) + nombre + "\n")
        if (v is ViewGroup) for (i in 0 until v.childCount) sb.append(describir(v.getChildAt(i), nivel + 1))
        return sb.toString()
    }
}
