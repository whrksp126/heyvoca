package com.ghmate.heyvoca

import android.os.Bundle
import android.view.KeyEvent
import android.widget.EditText
import androidx.core.app.NotificationManagerCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.ReactApplication
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "heyvoca"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onCreate(savedInstanceState: Bundle?) {
    HeyLaunchModule.restored = savedInstanceState != null
    HeyOta.launched(applicationContext)
    super.onCreate(savedInstanceState)
  }

  /** 하드웨어 키보드 — 글자 칸에 쓰는 중이 아니면 화면 코드로 보낸다(숫자로 보기 고르기, Enter 로 다음) */
  override fun dispatchKeyEvent(e: KeyEvent): Boolean {
    if (e.action == KeyEvent.ACTION_DOWN && e.repeatCount == 0 && currentFocus !is EditText && !e.isCtrlPressed && !e.isMetaPressed) {
      val key = when (e.keyCode) {
        KeyEvent.KEYCODE_ENTER, KeyEvent.KEYCODE_NUMPAD_ENTER -> "Enter"
        KeyEvent.KEYCODE_DEL -> "Backspace"
        KeyEvent.KEYCODE_ESCAPE -> "Escape"
        KeyEvent.KEYCODE_SPACE -> " "
        else -> e.unicodeChar.takeIf { it > 32 }?.toChar()?.toString()
      }
      if (key != null) {
        try {
          (application as ReactApplication).reactNativeHost.reactInstanceManager.currentReactContext
            ?.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)?.emit("hvKey", key)
        } catch (_: Exception) {}
        return true
      }
    }
    return super.dispatchKeyEvent(e)
  }

  /**
   * 앱 실행·포그라운드 진입 시 상태바에 남은 우리 알림을 지운다. 런처 아이콘 배지(점·숫자)는
   * 남아 있는 알림 수로 붙으므로 알림을 지워야 같이 사라진다.
   */
  override fun onResume() {
    super.onResume()
    try {
      NotificationManagerCompat.from(this).cancelAll()
    } catch (_: Exception) {
    }
  }
}
