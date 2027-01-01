package expo.modules.camigeofence

import android.content.Context
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailabilityLight

/** Telefonda Google konum hizmeti var mı? Yoksa (Huawei, AOSP) ölçüm ve izleme Android'in kendi yolundan gider. */
object GoogleKonum {
    fun varMi(ctx: Context): Boolean =
        when (GoogleApiAvailabilityLight.getInstance().isGooglePlayServicesAvailable(ctx)) {
            ConnectionResult.SERVICE_MISSING, ConnectionResult.SERVICE_DISABLED, ConnectionResult.SERVICE_INVALID -> false
            else -> true
        }
}
