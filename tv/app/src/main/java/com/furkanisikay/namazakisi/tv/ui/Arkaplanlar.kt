package com.furkanisikay.namazakisi.tv.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.furkanisikay.namazakisi.cekirdek.DunyaBoyu
import com.furkanisikay.namazakisi.cekirdek.DunyaCizimi
import com.furkanisikay.namazakisi.cekirdek.DunyaKarari
import com.furkanisikay.namazakisi.cekirdek.DunyaVerisi
import com.furkanisikay.namazakisi.cekirdek.VakitAni
import com.furkanisikay.namazakisi.tv.R
import com.furkanisikay.namazakisi.tv.cekirdek.Ayet
import com.furkanisikay.namazakisi.tv.cekirdek.GununAyeti
import com.furkanisikay.namazakisi.tv.cekirdek.Il
import com.furkanisikay.namazakisi.tv.cekirdek.OzelGunler
import com.furkanisikay.namazakisi.tv.cekirdek.VakitHesabi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.FileNotFoundException
import java.nio.ByteBuffer
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** Dünyanın bir anı ve kişinin yeri (resim oranı). */
private class DunyaResmi(val resim: ImageBitmap, val siz: Offset?)

/** Son çizilen dünya: ekranlar arasında gidip gelince birkaç saniyelik çizim yinelenmez. */
private var sonDunya: Pair<String, DunyaResmi>? = null

/**
 * "Vakit size geliyor" dünyası: telefonun widget'ıyla aynı çizici ([DunyaCizimi]) ve döşeme.
 * Çizim arka planda sürer; hazır olana dek gece rengi durur, sonra yumuşak belirir.
 */
@Composable
fun Dunya(il: Il, simdiMs: Long, modifier: Modifier = Modifier) {
    val baglam = LocalContext.current
    val dilim = simdiMs / (DunyaKarari.YENILEME_DK * 60_000L)
    val anahtar = "${il.lat},${il.lng},$dilim"
    val dunya by produceState(sonDunya?.second, anahtar) {
        if (sonDunya?.first != anahtar) {
            // Tam çizim zayıf televizyonda saniyeler sürer: önce on altıda bir noktayla taslağı görünür.
            if (sonDunya == null) value = withContext(Dispatchers.Default) { dunyaCiz(baglam, il, simdiMs, 4) }
            withContext(Dispatchers.Default) { dunyaCiz(baglam, il, simdiMs) }?.let { sonDunya = anahtar to it }
        }
        value = sonDunya?.second
    }
    val siz = stringResource(R.string.dunya_siz)
    val olcer = rememberTextMeasurer()
    val yazi = remember(siz) { olcer.measure(siz, TextStyle(fontSize = 22.sp, fontWeight = FontWeight.SemiBold)) }
    Crossfade(dunya, modifier.fillMaxSize().background(Color(0xFF03060F)), tween(1100), label = "dunya") { d ->
        if (d == null) return@Crossfade
        Box(Modifier.fillMaxSize()) {
            Image(d.resim, null, Modifier.fillMaxSize(), contentScale = ContentScale.Crop)
            val yer = d.siz ?: return@Box
            Canvas(Modifier.fillMaxSize()) {
                val m = Offset(yer.x * size.width, yer.y * size.height)
                val k = size.width / 960.dp.toPx()
                drawCircle(Color(0xFF5BE08A), 6.5.dp.toPx() * k, m)
                drawCircle(Color(0xFF03060F), 6.5.dp.toPx() * k, m, style = Stroke(2.5.dp.toPx() * k))
                if (k < .5f) return@Canvas
                val sol = Offset(m.x - yazi.size.width - 12.dp.toPx(), m.y - yazi.size.height / 2)
                drawText(yazi, Color(0xFF03060F), sol, drawStyle = Stroke(4.dp.toPx(), join = StrokeJoin.Round))
                // Yazının fırçası paylaşılır: Fill yazılmazsa önceki çağrının kontur biçimi kalır.
                drawText(yazi, Color.White, sol, drawStyle = Fill)
            }
        }
    }
}

private fun dunyaCiz(baglam: Context, il: Il, simdiMs: Long, bolen: Int = 1): DunyaResmi? {
    val en = EN / bolen
    val boy = BOY / bolen
    val bugun = Instant.ofEpochMilli(simdiMs).atZone(ZoneId.systemDefault()).toLocalDate()
    val vakitler = (-1L..1L).flatMap { g ->
        val gun = bugun.plusDays(g)
        VakitHesabi.hesapla(il.lat, il.lng, gun, il.hesap).sirali()
            .mapIndexed { i, (_, ms) -> VakitAni(DunyaKarari.SIRA[i], ms, gun.toString()) }
    }
    val veri = DunyaVerisi(il.lat, il.lng, "", "", emptyMap(), emptyList())
    val hal = DunyaKarari.hal(vakitler, simdiMs, veri) { false } ?: return null
    val ham = baglam.assets.open("dunya_karolari.bin").use { it.readBytes() }
    val uzunluk = ByteBuffer.wrap(ham).asIntBuffer().let { b -> IntArray(DunyaCizimi.KARO_SAYISI) { b.get(it) } }
    val cizim = DunyaCizimi(DunyaBoyu.BUYUK, en, boy, veri, hal, simdiMs)
    val noktalar = cizim.ciz { i ->
        BitmapFactory.decodeByteArray(ham, 4 * uzunluk.size + uzunluk.take(i).sum(), uzunluk[i])?.let { b ->
            IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height); b.recycle() }
        }
    }
    val yer = cizim.yer(il.lat, il.lng)?.takeIf { (x, y) -> x in 0f..en.toFloat() && y in 0f..boy.toFloat() }
    return DunyaResmi(
        Bitmap.createBitmap(noktalar, en, boy, Bitmap.Config.ARGB_8888).asImageBitmap(),
        yer?.let { Offset(it.first / en, it.second / boy) },
    )
}

private const val EN = 960
private const val BOY = 540

/** Namaz gününün ayeti; paket arka planda açılır. */
@Composable
fun gununAyeti(gun: LocalDate): Ayet? {
    val baglam = LocalContext.current
    val dil = stringResource(R.string.dil_kodu)
    val ayet by produceState<Ayet?>(null, gun, dil) {
        value = withContext(Dispatchers.IO) {
            GununAyeti.sec(gun, dil) { ad ->
                try {
                    baglam.assets.open("ayet/$ad.ts").bufferedReader().use { it.readText() }
                } catch (_: FileNotFoundException) {
                    null
                }
            }
        }
    }
    return ayet
}

@Composable
fun AyetYazisi(ayet: Ayet, ozel: OzelGunler, boy: TextUnit, modifier: Modifier = Modifier) {
    val dil = stringResource(R.string.dil_kodu)
    val sure = if (dil == "tr") ozel.sureAdi(ayet.sure) else null
    val kunye = if (sure != null) "$sure sûresi, ${ayet.ref.substringAfter(':')}. ayet" else "${stringResource(R.string.ayet_kuran)} ${ayet.ref}"
    Column(modifier) {
        SahneYazisi(
            ayet.meal ?: ayet.ar, boy, Modifier.weight(1f, fill = false), satir = 8,
            agirlik = if (ayet.meal == null) FontWeight.Normal else FontWeight.SemiBold, buyuk = ayet.meal != null, enKucuk = .3f,
        )
        Spacer(Modifier.height(12.dp))
        SahneYazisi(kunye.yerelRakam(), 22.sp, agirlik = FontWeight.Medium, buyuk = false)
        // Kaynağın gösterilmesi mealin kullanım şartıdır.
        ayet.kaynak?.let { SahneYazisi(it, 15.sp, renk = Color.White.copy(alpha = .7f), agirlik = FontWeight.Normal, buyuk = false) }
    }
}
