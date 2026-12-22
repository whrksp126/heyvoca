package com.ghmate.heyvoca

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.uimanager.ViewManager

/**
 * 앱이 어떻게 켜졌나 — OS 가 메모리 때문에 정리했다가 다시 켠 경우만 restored=true.
 * (사용자가 최근 앱에서 지웠거나 재부팅한 뒤에는 savedInstanceState 가 없다)
 */
class HeyLaunchModule(ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "HeyLaunch"
  override fun getConstants(): Map<String, Any> = mapOf("restored" to restored)
  companion object { @Volatile var restored = false }
}

class HeyLaunchPackage : ReactPackage {
  override fun createNativeModules(c: ReactApplicationContext): List<NativeModule> = listOf(HeyLaunchModule(c), HeyOtaModule(c))
  override fun createViewManagers(c: ReactApplicationContext): List<ViewManager<*, *>> = listOf(HeyShadowManager())
}
