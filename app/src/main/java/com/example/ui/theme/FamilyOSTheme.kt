package com.example.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

enum class AppMoodTheme(val label: String) {
  ROYAL_INDIGO("Royal Indigo"),
  BOTANICAL_SANCTUARY("Sanctuary"),
}

private val IndigoLight = lightColorScheme(
  primary = Color(0xFF364FC7),
  onPrimary = Color(0xFFFFFFFF),
  primaryContainer = Color(0xFFE4EAFF),
  onPrimaryContainer = Color(0xFF1A2246),
  secondary = Color(0xFF149E72),
  onSecondary = Color(0xFFFFFFFF),
  secondaryContainer = Color(0xFFE3F7EE),
  onSecondaryContainer = Color(0xFF0F5132),
  tertiary = Color(0xFF7C3AED),
  background = Color(0xFFF4F6FC),
  onBackground = Color(0xFF1A2246),
  surface = Color(0xFFFFFFFF),
  onSurface = Color(0xFF1A2246),
  surfaceVariant = Color(0xFFEEF2FC),
  onSurfaceVariant = Color(0xFF5A668F),
  outline = Color(0xFFD5DDF5),
  error = Color(0xFFC2304A),
)

private val IndigoDark = darkColorScheme(
  primary = Color(0xFF849DFF),
  onPrimary = Color(0xFF10193F),
  primaryContainer = Color(0xFF253470),
  onPrimaryContainer = Color(0xFFE8EEFF),
  secondary = Color(0xFF66D9B2),
  onSecondary = Color(0xFF0A2A20),
  secondaryContainer = Color(0xFF1B3A37),
  onSecondaryContainer = Color(0xFFD2F7EA),
  tertiary = Color(0xFFFFC978),
  background = Color(0xFF0E1326),
  onBackground = Color(0xFFF6F8FF),
  surface = Color(0xFF161E38),
  onSurface = Color(0xFFF6F8FF),
  surfaceVariant = Color(0xFF212B4D),
  onSurfaceVariant = Color(0xFFC5CFF0),
  outline = Color(0xFF3B4B80),
  error = Color(0xFFFF96A8),
)

private val SanctuaryLight = lightColorScheme(
  primary = Color(0xFF1C3531),
  onPrimary = Color(0xFFF8F4EC),
  primaryContainer = Color(0xFFDCE8E2),
  onPrimaryContainer = Color(0xFF142724),
  secondary = Color(0xFF9C6312),
  onSecondary = Color(0xFFFFFCF7),
  secondaryContainer = Color(0xFFF4E4C3),
  onSecondaryContainer = Color(0xFF5D3A08),
  tertiary = Color(0xFF2A5861),
  background = Color(0xFFF6F1E6),
  onBackground = Color(0xFF142724),
  surface = Color(0xFFFFFCF7),
  onSurface = Color(0xFF142724),
  surfaceVariant = Color(0xFFEFE7D6),
  onSurfaceVariant = Color(0xFF385049),
  outline = Color(0xFFE2D5BC),
  error = Color(0xFFB83B2F),
)

private val SanctuaryDark = darkColorScheme(
  primary = Color(0xFFF3C97A),
  onPrimary = Color(0xFF142724),
  primaryContainer = Color(0xFF284D47),
  onPrimaryContainer = Color(0xFFF8F4EC),
  secondary = Color(0xFF7FB8A8),
  onSecondary = Color(0xFF0E1619),
  secondaryContainer = Color(0xFF1F3834),
  onSecondaryContainer = Color(0xFFD5EDE6),
  tertiary = Color(0xFF9AC5CE),
  background = Color(0xFF0E1619),
  onBackground = Color(0xFFF8F4EC),
  surface = Color(0xFF142023),
  onSurface = Color(0xFFF8F4EC),
  surfaceVariant = Color(0xFF1E2F34),
  onSurfaceVariant = Color(0xFFDCE2DE),
  outline = Color(0xFF334B51),
  error = Color(0xFFE98A80),
)

@Composable
fun FamilyOSTheme(
  darkTheme: Boolean,
  moodTheme: AppMoodTheme,
  content: @Composable () -> Unit,
) {
  val scheme = when (moodTheme) {
    AppMoodTheme.ROYAL_INDIGO -> if (darkTheme) IndigoDark else IndigoLight
    AppMoodTheme.BOTANICAL_SANCTUARY -> if (darkTheme) SanctuaryDark else SanctuaryLight
  }
  MaterialTheme(
    colorScheme = scheme,
    content = content,
  )
}
