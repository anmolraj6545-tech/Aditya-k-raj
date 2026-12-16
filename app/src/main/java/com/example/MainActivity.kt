package com.example

import android.annotation.SuppressLint
import android.content.Context
import android.content.SharedPreferences
import android.graphics.Color as AndroidColor
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.example.ui.theme.MidnightNavy
import com.example.ui.theme.MyApplicationTheme

private const val ASSET_HOST = "appassets.androidplatform.net"
private const val ENTRY_URL = "https://$ASSET_HOST/www/index.html"

private fun mimeTypeForPath(path: String): String {
  return when {
    path.endsWith(".html", ignoreCase = true) -> "text/html"
    path.endsWith(".css", ignoreCase = true) -> "text/css"
    path.endsWith(".js", ignoreCase = true) -> "application/javascript"
    path.endsWith(".json", ignoreCase = true) -> "application/json"
    path.endsWith(".png", ignoreCase = true) -> "image/png"
    path.endsWith(".jpg", ignoreCase = true) || path.endsWith(".jpeg", ignoreCase = true) -> "image/jpeg"
    path.endsWith(".svg", ignoreCase = true) -> "image/svg+xml"
    else -> "application/octet-stream"
  }
}

class GameProgressBridge(private val prefs: SharedPreferences) {
  @JavascriptInterface
  fun saveProgress(json: String) {
    prefs.edit().putString(KEY_SAVE_DATA, json).apply()
  }

  @JavascriptInterface
  fun loadProgress(): String {
    return prefs.getString(KEY_SAVE_DATA, "") ?: ""
  }

  companion object {
    private const val KEY_SAVE_DATA = "aditya_world_save_v1"
  }
}

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(AndroidColor.TRANSPARENT),
    )
    setContent {
      MyApplicationTheme {
        AdityaWorldGameScreen(onExitRequested = { finish() })
      }
    }
  }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun AdityaWorldGameScreen(onExitRequested: () -> Unit) {
  val context = LocalContext.current
  val lifecycleOwner = LocalLifecycleOwner.current
  val prefs = remember(context) {
    context.getSharedPreferences("aditya_world_prefs", Context.MODE_PRIVATE)
  }
  val bridge = remember(prefs) { GameProgressBridge(prefs) }
  var webViewRef by remember { mutableStateOf<WebView?>(null) }
  var reloadKey by remember { mutableIntStateOf(0) }

  BackHandler {
    val wv = webViewRef
    if (wv != null) {
      wv.evaluateJavascript(
        "(function(){ return window.AdityaWorld && window.AdityaWorld.handleBack ? window.AdityaWorld.handleBack() : false; })()"
      ) { result ->
        if (result != "true") {
          onExitRequested()
        }
      }
    } else {
      onExitRequested()
    }
  }

  DisposableEffect(lifecycleOwner, webViewRef) {
    val observer = LifecycleEventObserver { _, event ->
      val wv = webViewRef ?: return@LifecycleEventObserver
      when (event) {
        Lifecycle.Event.ON_PAUSE -> {
          wv.evaluateJavascript("window.AdityaWorld && window.AdityaWorld.onHostPause && window.AdityaWorld.onHostPause();", null)
          wv.onPause()
        }
        Lifecycle.Event.ON_RESUME -> {
          wv.onResume()
        }
        else -> Unit
      }
    }
    lifecycleOwner.lifecycle.addObserver(observer)
    onDispose {
      lifecycleOwner.lifecycle.removeObserver(observer)
    }
  }

  Box(
    modifier = Modifier
      .fillMaxSize()
      .background(MidnightNavy)
      .windowInsetsPadding(WindowInsets.safeDrawing)
  ) {
    key(reloadKey) {
      AndroidView(
        modifier = Modifier.fillMaxSize().testTag("game_webview"),
        factory = { ctx ->
          WebView(ctx).apply {
            setBackgroundColor(AndroidColor.parseColor("#0B132B"))
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            settings.apply {
              javaScriptEnabled = true
              domStorageEnabled = true
              databaseEnabled = true
              mediaPlaybackRequiresUserGesture = false
              cacheMode = WebSettings.LOAD_DEFAULT
              useWideViewPort = true
              loadWithOverviewMode = true
            }
            webChromeClient = object : WebChromeClient() {
              override fun onConsoleMessage(consoleMessage: ConsoleMessage?): Boolean {
                if (consoleMessage?.messageLevel() == ConsoleMessage.MessageLevel.ERROR) {
                  Log.e("AdityaWorldWeb", "${consoleMessage.message()} (${consoleMessage.sourceId()}:${consoleMessage.lineNumber()})")
                }
                return super.onConsoleMessage(consoleMessage)
              }
            }
            webViewClient = object : WebViewClient() {
              override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                val url = request?.url ?: return super.shouldInterceptRequest(view, request)
                if (url.host == ASSET_HOST) {
                  val assetPath = url.path?.removePrefix("/") ?: return null
                  return try {
                    val stream = ctx.assets.open(assetPath)
                    WebResourceResponse(mimeTypeForPath(assetPath), "UTF-8", stream)
                  } catch (_: Exception) {
                    null
                  }
                }
                return super.shouldInterceptRequest(view, request)
              }

              override fun onRenderProcessGone(view: WebView?, detail: RenderProcessGoneDetail?): Boolean {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                  Log.w("AdityaWorldWeb", "Render process gone (didCrash=${detail?.didCrash()}), recreating WebView.")
                }
                webViewRef = null
                reloadKey += 1
                return true
              }
            }
            addJavascriptInterface(bridge, "AndroidBridge")
            loadUrl(ENTRY_URL)
            webViewRef = this
          }
        },
        onRelease = { wv ->
          wv.destroy()
        },
      )
    }
  }
}
