package ec.appollo.app

/** GENERADO por tools/gen_iconos_widget.py: no se edita a mano. Imágenes de las filas del widget (ícono de la actividad y número de prioridad). */
object IconosWidget {
    const val MAX_NUMERO = 12

    private val ICONOS: Map<String, Int> = mapOf(
        "man-agua" to R.drawable.ic_widget_man_agua,
        "man-alimento" to R.drawable.ic_widget_man_alimento,
        "man-cambio-fase" to R.drawable.ic_widget_man_cambio_fase,
        "man-temperatura" to R.drawable.ic_widget_man_temperatura,
        "man-humedad" to R.drawable.ic_widget_man_humedad,
        "man-ventilacion" to R.drawable.ic_widget_man_ventilacion,
        "man-luz" to R.drawable.ic_widget_man_luz,
        "man-densidad" to R.drawable.ic_widget_man_densidad,
        "man-bioseguridad" to R.drawable.ic_widget_man_bioseguridad,
        "man-cama" to R.drawable.ic_widget_man_cama,
        "man-recoger-huevos" to R.drawable.ic_widget_man_recoger_huevos,
        "man-limpieza" to R.drawable.ic_widget_man_limpieza,
        "man-llegada" to R.drawable.ic_widget_man_llegada,
        "man-seleccion" to R.drawable.ic_widget_man_seleccion,
        "man-registros" to R.drawable.ic_widget_man_registros,
        "man-vitaminas" to R.drawable.ic_widget_man_vitaminas,
        "san-vacuna" to R.drawable.ic_widget_san_vacuna,
        "san-desparasitacion" to R.drawable.ic_widget_san_desparasitacion,
        "san-remedio-casero" to R.drawable.ic_widget_san_remedio_casero,
        "san-quimico" to R.drawable.ic_widget_san_quimico,
        "san-retiro" to R.drawable.ic_widget_san_retiro,
        "san-plagas" to R.drawable.ic_widget_san_plagas,
        "reg-mortalidad" to R.drawable.ic_widget_reg_mortalidad,
        "reg-alimento" to R.drawable.ic_widget_reg_alimento,
        "reg-huevos" to R.drawable.ic_widget_reg_huevos,
        "reg-peso" to R.drawable.ic_widget_reg_peso,
        "reg-vacuna" to R.drawable.ic_widget_reg_vacuna,
        "reg-sanidad" to R.drawable.ic_widget_reg_sanidad,
        "reg-venta" to R.drawable.ic_widget_reg_venta,
        "al-mortalidad" to R.drawable.ic_widget_al_mortalidad,
        "al-sin-registro" to R.drawable.ic_widget_al_sin_registro,
        "al-postura" to R.drawable.ic_widget_al_postura,
        "al-vacuna" to R.drawable.ic_widget_al_vacuna,
        "al-retiro" to R.drawable.ic_widget_al_retiro,
        "al-etiqueta" to R.drawable.ic_widget_al_etiqueta,
        "al-fase" to R.drawable.ic_widget_al_fase,
        "al-inventario" to R.drawable.ic_widget_al_inventario,
        "al-respaldo" to R.drawable.ic_widget_al_respaldo,
        "al-plan" to R.drawable.ic_widget_al_plan
    )

    private val URGENTES = intArrayOf(R.drawable.num_u_1, R.drawable.num_u_2, R.drawable.num_u_3, R.drawable.num_u_4, R.drawable.num_u_5, R.drawable.num_u_6, R.drawable.num_u_7, R.drawable.num_u_8, R.drawable.num_u_9, R.drawable.num_u_10, R.drawable.num_u_11, R.drawable.num_u_12)
    private val ATENCION = intArrayOf(R.drawable.num_a_1, R.drawable.num_a_2, R.drawable.num_a_3, R.drawable.num_a_4, R.drawable.num_a_5, R.drawable.num_a_6, R.drawable.num_a_7, R.drawable.num_a_8, R.drawable.num_a_9, R.drawable.num_a_10, R.drawable.num_a_11, R.drawable.num_a_12)
    private val NORMALES = intArrayOf(R.drawable.num_n_1, R.drawable.num_n_2, R.drawable.num_n_3, R.drawable.num_n_4, R.drawable.num_n_5, R.drawable.num_n_6, R.drawable.num_n_7, R.drawable.num_n_8, R.drawable.num_n_9, R.drawable.num_n_10, R.drawable.num_n_11, R.drawable.num_n_12)

    /** Ícono de la actividad según la clave de escena de la app; sin clave conocida, la libreta neutra. */
    fun icono(clave: String?): Int = ICONOS[clave] ?: R.drawable.ic_widget_man_registros

    /** Insignia con el número de prioridad (1 es lo más importante); pasado el 12, la del 12. */
    fun numero(posicion: Int, urgente: Boolean, atencion: Boolean): Int {
        val tabla = if (urgente) URGENTES else if (atencion) ATENCION else NORMALES
        return tabla[(posicion.coerceIn(1, MAX_NUMERO)) - 1]
    }
}
