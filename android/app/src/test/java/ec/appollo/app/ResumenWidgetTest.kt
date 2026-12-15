package ec.appollo.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ResumenWidgetTest {
    private val hoy = "2026-12-14"
    private val viejo = "Abre Appollo para ver tus tareas"

    private fun json(fecha: String = hoy, pendientes: Int = 3, sinLotes: Boolean = false, v: Int = 1, prot: String = "null") =
        """{"v":$v,"fecha":"$fecha","generado":"2026-12-14T12:00:00.000Z","sinLotes":$sinLotes,"pendientes":$pendientes,"urgentes":0,"total":$pendientes,"protagonista":$prot,"momentos":{"manana":0,"mediodia":0,"tarde":0},"todoHecho":false}"""

    @Test fun tresPendientes() {
        val v = vistaWidget(json(pendientes = 3), hoy)
        assertEquals("3", v.cifra)
        assertEquals("tareas pendientes", v.etiqueta)
    }

    @Test fun unaPendiente() {
        val v = vistaWidget(json(pendientes = 1), hoy)
        assertEquals("1", v.cifra)
        assertEquals("tarea pendiente", v.etiqueta)
    }

    @Test fun masDeNoventaYNueve() {
        assertEquals("99+", vistaWidget(json(pendientes = 150), hoy).cifra)
    }

    @Test fun resumenViejoOInvalido() {
        listOf(json(fecha = "2026-12-13"), null, "{", json(v = 2)).forEach {
            val v = vistaWidget(it, hoy)
            assertEquals(viejo, v.etiqueta)
            assertNull(v.cifra)
            assertNull(v.titulo)
        }
    }

    @Test fun sinLotes() {
        val v = vistaWidget(json(sinLotes = true, pendientes = 0), hoy)
        assertEquals("Sin lotes activos", v.etiqueta)
        assertNull(v.cifra)
    }

    @Test fun listoPorHoy() {
        val v = vistaWidget(json(pendientes = 0), hoy)
        assertEquals("Listo por hoy", v.etiqueta)
        assertNull(v.cifra)
    }

    @Test fun protagonistaRoja() {
        val titulo = "Vacuna «Newcastle» · Galpón ñ"
        val v = vistaWidget(json(prot = """{"titulo":"$titulo","detalle":"d","gravedad":"rojo"}"""), hoy)
        assertEquals("Urgente · $titulo", v.titulo)
        assertTrue(v.urgente)
    }

    @Test fun protagonistaNormal() {
        val v = vistaWidget(json(prot = """{"titulo":"Dar agua","detalle":"d","gravedad":null}"""), hoy)
        assertEquals("Dar agua", v.titulo)
        assertFalse(v.urgente)
    }

    @Test fun rutaHoy() {
        val js = jsParaRuta("#/hoy")
        assertNotNull(js)
        assertTrue(js!!.contains("#/hoy"))
    }

    @Test fun otrasRutas() {
        assertNull(jsParaRuta("javascript:alert(1)"))
        assertNull(jsParaRuta("#/lotes"))
        assertNull(jsParaRuta(null))
    }
}
