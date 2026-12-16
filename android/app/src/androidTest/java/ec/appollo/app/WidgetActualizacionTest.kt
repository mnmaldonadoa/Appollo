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
import android.widget.ListView
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * La actualización de la app con el widget YA puesto en la pantalla (lo que vive Nicolás al instalar un APK nuevo encima del anterior).
 * No corre sola: la ejecuta .github/workflows/android.yml en dos fases, con `-e fase colocar` (app anterior instalada)
 * y `-e fase comprobar` (después de instalar encima la app nueva). Esta clase no usa nada de la app salvo su nombre,
 * porque en la fase 1 la app instalada es la vieja.
 */
@RunWith(AndroidJUnit4::class)
class WidgetActualizacionTest {
    private val inst = InstrumentationRegistry.getInstrumentation()
    private val ctx: Context = inst.targetContext
    private val fase: String? = InstrumentationRegistry.getArguments().getString("fase")
    private val proveedor = ComponentName(ctx.packageName, "ec.appollo.app.WidgetHoy")
    private val notas = ctx.getSharedPreferences("prueba_actualizacion", Context.MODE_PRIVATE)

    private fun <T> enHiloPrincipal(f: () -> T): T {
        var r: Result<T>? = null
        inst.runOnMainSync { r = runCatching(f) }
        return r!!.getOrThrow()
    }

    private fun describir(v: View, nivel: Int): String {
        val nombre = v.javaClass.simpleName + (if (v is TextView) " «" + v.text + "»" else "") +
            (if (v.id != View.NO_ID) " #" + runCatching { v.resources.getResourceEntryName(v.id) }.getOrDefault(v.id.toString()) else "")
        val sb = StringBuilder("  ".repeat(nivel) + nombre + "\n")
        if (v is ViewGroup) for (i in 0 until v.childCount) sb.append(describir(v.getChildAt(i), nivel + 1))
        return sb.toString()
    }

    private fun medir(vista: View) {
        vista.measure(
            View.MeasureSpec.makeMeasureSpec(900, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(1200, View.MeasureSpec.EXACTLY)
        )
        vista.layout(0, 0, vista.measuredWidth, vista.measuredHeight)
    }

    /** Fase 1, con la app ANTERIOR instalada: el usuario pone el widget en la pantalla y el sistema lo dibuja. */
    @Test fun colocar() {
        assumeTrue(fase == "colocar")
        // UiAutomation.adoptShellPermissionIdentity existe desde Android 10 (API 29); en Android 9 (API 28) lanza NoSuchMethodError. Solo ahí se salta; en 29 o más corre completa (el CI la cubre en 31, 34 y 36).
        assumeTrue("requiere Android 10 o más", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val hoy = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
        val json = """{"v":1,"fecha":"$hoy","sinLotes":false,"pendientes":3,"urgentes":1,"protagonista":{"titulo":"Revisar mortalidad","gravedad":"rojo"},"tareas":[{"titulo":"Revisar mortalidad","corto":"Revisar mortalidad","icono":"al-mortalidad","gravedad":"rojo"},{"titulo":"Tomar la temperatura","corto":"Tomar temperatura","icono":"man-temperatura","gravedad":null}]}"""
        ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE).edit().putString("appollo.hoy", json).commit()
        val ua = inst.uiAutomation
        ua.adoptShellPermissionIdentity(Manifest.permission.BIND_APPWIDGET)
        try {
            val mgr = AppWidgetManager.getInstance(ctx)
            val host = AppWidgetHost(ctx, 4343)
            val id = host.allocateAppWidgetId()
            assertTrue("bindAppWidgetIdIfAllowed", mgr.bindAppWidgetIdIfAllowed(id, proveedor))
            host.startListening()
            val info = mgr.getAppWidgetInfo(id)
            assertNotNull("info del widget anterior", info)
            val vista = enHiloPrincipal { host.createView(ctx, id, info) as AppWidgetHostView }
            // Deja que el proveedor viejo dibuje su widget.
            val limite = System.currentTimeMillis() + 15000
            var hijos = 0
            while (System.currentTimeMillis() < limite && hijos == 0) {
                Thread.sleep(500)
                hijos = enHiloPrincipal { medir(vista); vista.childCount }
            }
            println("Widget de la app anterior (id $id):\n" + enHiloPrincipal { describir(vista, 0) })
            notas.edit().putInt("id", id).commit()
            host.stopListening()   // el widget queda puesto en la pantalla; el sistema lo conserva al actualizar la app
        } finally {
            ua.dropShellPermissionIdentity()
        }
    }

    /** Fase 2, con la app NUEVA instalada encima: el widget que ya estaba puesto tiene que cargar, con su lista. */
    @Test fun comprobar() {
        assumeTrue(fase == "comprobar")
        // UiAutomation.adoptShellPermissionIdentity existe desde Android 10 (API 29); en Android 9 (API 28) lanza NoSuchMethodError. Solo ahí se salta; en 29 o más corre completa (el CI la cubre en 31, 34 y 36).
        assumeTrue("requiere Android 10 o más", Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
        val id = notas.getInt("id", -1)
        assertTrue("la fase 1 no dejó un widget puesto", id != -1)
        val ua = inst.uiAutomation
        ua.adoptShellPermissionIdentity(Manifest.permission.BIND_APPWIDGET)
        try {
            val mgr = AppWidgetManager.getInstance(ctx)
            val info = mgr.getAppWidgetInfo(id)
            assertNotNull("el widget puesto antes de actualizar desapareció del sistema", info)
            val host = AppWidgetHost(ctx, 4343)
            host.startListening()
            val vista = enHiloPrincipal { host.createView(ctx, id, info) as AppWidgetHostView }
            var lista: ListView? = null
            var filas = 0
            val limite = System.currentTimeMillis() + 30000
            while (System.currentTimeMillis() < limite && (lista == null || filas == 0)) {
                enHiloPrincipal { medir(vista); lista = vista.findViewById(R.id.widget_lista); filas = lista?.count ?: 0 }
                if (lista == null || filas == 0) Thread.sleep(500)
            }
            val arbol = enHiloPrincipal { describir(vista, 0) }
            println("Widget tras actualizar la app (id $id):\n$arbol")
            assertNotNull("tras actualizar la app el widget no cargó (probable «Problema al cargar el widget»). Árbol:\n$arbol", lista)
            assertTrue("la lista del widget quedó vacía tras actualizar. Árbol:\n$arbol", filas > 0)
            host.deleteAppWidgetId(id)
            host.stopListening()
        } finally {
            ua.dropShellPermissionIdentity()
        }
    }
}
