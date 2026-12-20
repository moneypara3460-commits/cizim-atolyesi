package com.cizimatolyesi.motionwear

import android.app.Activity
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.graphics.Color
import android.view.Gravity
import android.widget.*
import android.hardware.Sensor
import android.hardware.SensorManager
import com.google.android.gms.wearable.MessageClient
import com.google.android.gms.wearable.Wearable
import java.util.UUID

// V0.1: foreground-only receiver. Explicit opt-in each time the screen opens.
class MainActivity : Activity(), MessageClient.OnMessageReceivedListener {
    private lateinit var status: TextView
    private lateinit var message: TextView
    private lateinit var consent: Switch
    private var active = false
    private val seen = LinkedHashSet<String>()
    private var lastVibration = 0L
    private val client by lazy { Wearable.getMessageClient(this) }
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val scroll = ScrollView(this)
        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(24, 28, 24, 28)
            setBackgroundColor(Color.rgb(15,23,42))
        }
        fun label(value: String, size: Float, color: Int) = TextView(this).apply {
            text = value; textSize = size; setTextColor(color); gravity = Gravity.CENTER
        }
        layout.addView(label("MOTION LINK", 20f, Color.rgb(249,115,22)))
        status = label("Telefon kontrolü kapalı", 14f, Color.WHITE)
        layout.addView(status)
        consent = Switch(this).apply { text = "Telefon kontrolüne izin ver"; setTextColor(Color.WHITE) }
        layout.addView(consent)
        consent.setOnCheckedChangeListener { _, checked ->
            status.text = if (checked) "Komut bekleniyor" else "Telefon kontrolü kapalı"
        }
        message = label("Mesaj yok", 16f, Color.WHITE)
        layout.addView(message)
        val sensors = getSystemService(SENSOR_SERVICE) as SensorManager
        layout.addView(label(listOf(Sensor.TYPE_ACCELEROMETER to "İvme", Sensor.TYPE_GYROSCOPE to "Jiroskop", Sensor.TYPE_MAGNETIC_FIELD to "Pusula").joinToString("\n") { (type, name) ->
            name + ": " + if (sensors.getDefaultSensor(type) != null) "var" else "yok"
        }, 12f, Color.LTGRAY))
        layout.addView(Button(this).apply { text = "Bağlantıyı kontrol et"; setOnClickListener {
            Wearable.getNodeClient(this@MainActivity).connectedNodes.addOnSuccessListener { nodes ->
                status.text = if (nodes.isEmpty()) "Bağlı cihaz yok" else "Bağlı Wear OS düğümü: " + nodes.size + " (uygulama doğrulanmadı)"
            }.addOnFailureListener { status.text = "Bağlantı kontrolü başarısız" }
        } })
        scroll.addView(layout); setContentView(scroll)
    }
    override fun onStart() {
        super.onStart()
        active = true
        client.addListener(this).addOnFailureListener { status.text = "Dinleyici kurulamadı" }
    }
    override fun onStop() {
        active = false
        consent.isChecked = false
        client.removeListener(this)
        super.onStop()
    }
    override fun onMessageReceived(event: com.google.android.gms.wearable.MessageEvent) {
        if (event.path != "/motion-link/v1/command" || event.data.size > 1024) return
        val node = event.sourceNodeId
        val data = event.data.copyOf()
        runOnUiThread {
            if (!active || !consent.isChecked) return@runOnUiThread
            val obj = try { org.json.JSONObject(data.toString(Charsets.UTF_8)) } catch (_: Exception) { return@runOnUiThread }
            val id = obj.optString("id")
            if (try { UUID.fromString(id).toString() != id } catch (_: Exception) { true }) return@runOnUiThread
            if (id in seen) return@runOnUiThread
            seen.add(id)
            if (seen.size > 128) seen.remove(seen.first())
            val result = when (obj.optString("type")) {
                "ping" -> "ok"
                "message" -> {
                    val text = obj.optString("text")
                    if (text.isBlank() || text.length > 120) "invalid" else { message.text = text; "ok" }
                }
                "vibrate" -> {
                    val now = android.os.SystemClock.elapsedRealtime()
                    val vibrator = getSystemService(VIBRATOR_SERVICE) as Vibrator
                    if (now - lastVibration < 2000 || !vibrator.hasVibrator()) "unavailable"
                    else { lastVibration = now; vibrator.vibrate(VibrationEffect.createOneShot(250, VibrationEffect.DEFAULT_AMPLITUDE)); "ok" }
                }
                else -> "unsupported"
            }
            status.text = "Komut: " + if (result == "ok") "alındı" else "uygulanamadı"
            val ack = org.json.JSONObject().put("id", id).put("result", result).toString()
            client.sendMessage(node, "/motion-link/v1/ack", ack.toByteArray(Charsets.UTF_8))
        }
    }
}
