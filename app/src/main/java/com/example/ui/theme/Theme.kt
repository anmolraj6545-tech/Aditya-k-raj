package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable

private val AdityaWorldColorScheme =
  darkColorScheme(
    primary = NeonCyan,
    onPrimary = MidnightNavy,
    secondary = SolarGold,
    onSecondary = MidnightNavy,
    tertiary = EmeraldMint,
    background = MidnightNavy,
    onBackground = TextPrimary,
    surface = DeepSpace,
    onSurface = TextPrimary,
    surfaceVariant = SurfaceElevated,
    onSurfaceVariant = TextSecondary,
    error = CrimsonPulse,
  )

@Composable
fun MyApplicationTheme(content: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = AdityaWorldColorScheme,
    typography = Typography,
    content = content,
  )
}
