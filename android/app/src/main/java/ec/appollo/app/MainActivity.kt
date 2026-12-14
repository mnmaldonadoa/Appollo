package ec.appollo.app

import android.content.Intent
import android.content.SharedPreferences
import android.os.Bundle
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    private var oyente: SharedPreferences.OnSharedPreferenceChangeListener? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val l = SharedPreferences.OnSharedPreferenceChangeListener { _, clave ->
            if (clave == CLAVE) WidgetHoy.actualizarTodos(this)
        }
        oyente = l
        getSharedPreferences(GRUPO, MODE_PRIVATE).registerOnSharedPreferenceChangeListener(l)
    }

    override fun onPause() {
        super.onPause()
        WidgetHoy.actualizarTodos(this)
    }

    override fun onDestroy() {
        oyente?.let { getSharedPreferences(GRUPO, MODE_PRIVATE).unregisterOnSharedPreferenceChangeListener(it) }
        oyente = null
        super.onDestroy()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        val js = jsParaRuta(intent.getStringExtra(EXTRA_RUTA))
        if (js != null) {
            val web = bridge.webView
            web.post { web.evaluateJavascript(js, null) }
        }
    }
}
