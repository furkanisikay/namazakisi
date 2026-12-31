package com.furkanisikay.namazakisi.tv.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.tv.R
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

private const val TANE = 33
private val ZIKIRLER = listOf(R.string.tesbih_subhanallah, R.string.tesbih_elhamdulillah, R.string.tesbih_allahuekber)

/** Seccadeden okunan tesbihat: solda zikir, sağda 33'lük tesbih ve sayı. [n] 0 – 99. */
@Composable
fun Tesbihat(n: Int) {
    val sira = (n - 1).coerceAtLeast(0) / TANE
    val sayi = n - sira * TANE
    val gelen by animateFloatAsState(sayi.toFloat(), tween(if (hareketAzaltilmis() || sayi == 1) 0 else 320), label = "tane")
    Box(Modifier.fillMaxSize()) {
        Column(Modifier.align(Alignment.CenterStart).padding(start = 56.dp).width(400.dp)) {
            SahneYazisi(stringResource(ZIKIRLER[sira]), 64.sp, satir = 2)
            Spacer(Modifier.height(22.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                for (i in ZIKIRLER.indices) Box(Modifier.size(if (i == sira) 34.dp else 14.dp, 14.dp).background(if (i <= sira) TANE_ISIK else Color(0x4DFFFFFF), CircleShape))
            }
        }
        Box(Modifier.align(Alignment.CenterEnd).padding(end = 48.dp).size(430.dp), contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                val r = size.width / 2 - 18.dp.toPx()
                drawCircle(Color(0xFF8A6A48), r, style = Stroke(2.5.dp.toPx()))
                for (k in 0 until TANE) {
                    val a = -PI / 2 + (k + .5) / TANE * 2 * PI
                    val dolu = (gelen - k).coerceIn(0f, 1f)
                    drawCircle(lerp(Color(0xFF6D4A2C), TANE_ISIK, dolu), (13 + 3.5f * dolu).dp.toPx(), center + Offset((r * cos(a)).toFloat(), (r * sin(a)).toFloat()))
                }
            }
            SahneYazisi("$sayi".yerelRakam(), 120.sp)
        }
    }
}

private val TANE_ISIK = Color(0xFFFFD98A)
