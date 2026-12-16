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

    private fun conTareas(tareas: String, urgentes: Int = 0) =
        """{"v":1,"fecha":"$hoy","generado":"2026-12-14T12:00:00.000Z","sinLotes":false,"pendientes":5,"urgentes":$urgentes,"total":5,"protagonista":null,"tareas":$tareas,"momentos":{"manana":0,"mediodia":0,"tarde":0},"todoHecho":false}"""

    @Test fun listaEnOrdenDeImportancia() {
        val v = vistaWidget(conTareas("""[{"titulo":"Dar agua","gravedad":null},{"titulo":"Vacuna","gravedad":"rojo"},{"titulo":"Etiqueta","gravedad":"ambar"},{"titulo":"Pesar","gravedad":null}]""", urgentes = 1), hoy)
        assertEquals(listOf("Vacuna", "Etiqueta", "Dar agua", "Pesar"), v.tareas.map { it.titulo })
        assertTrue(v.tareas[0].urgente)
        assertTrue(v.tareas[1].atencion)
        assertEquals("Vacuna", v.tareas[0].texto)
        assertEquals("Etiqueta", v.tareas[1].texto)
        assertEquals(EstadoPipa.ALERTA, v.pipa)
    }

    @Test fun muestraLaFraseCortaYElIconoDeLaApp() {
        val v = vistaWidget(conTareas("""[{"titulo":"Revisa temperatura y humedad del galpón: 2 veces al día los primeros 5 días","corto":"Tomar temperatura","icono":"man-temperatura","gravedad":null},{"titulo":"Cada día: retira las aves muertas","corto":"Retirar aves muertas","icono":"reg-mortalidad","gravedad":"rojo"}]"""), hoy)
        assertEquals(listOf("Retirar aves muertas", "Tomar temperatura"), v.tareas.map { it.texto })
        assertEquals(listOf("reg-mortalidad", "man-temperatura"), v.tareas.map { it.icono })
    }

    @Test fun sinFraseCortaSeUsaElTitulo() {
        val v = vistaWidget(conTareas("""[{"titulo":"Dar agua","corto":"","gravedad":null},{"titulo":"Pesar","gravedad":null,"corto":null,"icono":null}]"""), hoy)
        assertEquals(listOf("Dar agua", "Pesar"), v.tareas.map { it.texto })
        assertNull(v.tareas[0].icono)
    }

    @Test fun caenTantasTareasComoManda_laApp_hastaElMaximo() {
        val trece = (1..13).joinToString(",", "[", "]") { """{"titulo":"T$it","gravedad":null}""" }
        val v = vistaWidget(conTareas(trece), hoy)
        assertEquals(MAX_TAREAS, v.tareas.size)
        assertEquals(12, MAX_TAREAS)
        assertEquals("T1", v.tareas.first().titulo)
        assertEquals("T12", v.tareas.last().titulo)
    }

    @Test fun descripcionDecimosLaPrioridadYLoUrgente() {
        assertEquals("Prioridad 1. Urgente. Retirar aves muertas", TareaWidget("x", "rojo", "Retirar aves muertas").descripcion(1))
        assertEquals("Prioridad 3. Tomar temperatura", TareaWidget("x", null, "Tomar temperatura").descripcion(3))
    }

    @Test fun listaRespetaElOrdenDeLaAppDentroDeCadaGrupo() {
        val v = vistaWidget(conTareas("""[{"titulo":"A","gravedad":null},{"titulo":"B","gravedad":null},{"titulo":"C","gravedad":"rojo"},{"titulo":"D","gravedad":"rojo"}]"""), hoy)
        assertEquals(listOf("C", "D", "A", "B"), v.tareas.map { it.titulo })
    }

    @Test fun sinListaVaLaProtagonista() {
        val v = vistaWidget(json(prot = """{"titulo":"Dar agua","detalle":"d","gravedad":null}"""), hoy)
        assertEquals(listOf("Dar agua"), v.tareas.map { it.titulo })
        assertEquals(EstadoPipa.NORMAL, v.pipa)
    }

    @Test fun listaConEntradasInvalidas() {
        val v = vistaWidget(conTareas("""[{"gravedad":"rojo"},{"titulo":"","gravedad":null},{"titulo":"Bueno","gravedad":"otra"},5]"""), hoy)
        assertEquals(listOf("Bueno"), v.tareas.map { it.titulo })
        assertFalse(v.tareas[0].urgente)
        assertFalse(v.tareas[0].atencion)
    }

    @Test fun pipaSegunElEstado() {
        assertEquals(EstadoPipa.DESCANSO, vistaWidget(json(pendientes = 0), hoy).pipa)
        assertEquals(EstadoPipa.BUSCA, vistaWidget(json(sinLotes = true, pendientes = 0), hoy).pipa)
        assertEquals(EstadoPipa.BUSCA, vistaWidget(null, hoy).pipa)
        assertEquals(EstadoPipa.NORMAL, vistaWidget(json(pendientes = 2), hoy).pipa)
        assertEquals(EstadoPipa.ALERTA, vistaWidget(json(prot = """{"titulo":"x","detalle":"","gravedad":"rojo"}"""), hoy).pipa)
    }
}
