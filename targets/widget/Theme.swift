// Theme.swift
//
// Colours come from the snapshot (the app's live palette — it follows the sport accent or the
// athlete's pick); anything missing falls back to Camp's default palette, Ember (src/ui/palettes.ts
// corner_orange). __tests__/widgets/widget.test.ts keeps these defaults in step with that palette.
//
// overTarget is the palette's warning amber, deliberately not danger red (FormX: "over-target is a
// state, not a verdict").

import SwiftUI

struct WidgetTheme {
    let background: Color
    let text: Color
    let textMuted: Color
    let textDim: Color
    let accent: Color
    let overTarget: Color

    static let defaultBackground = "#0B0B0D"
    static let defaultText = "#F4F3EF"
    static let defaultTextMuted = "#A1A1A8"
    static let defaultAccent = "#FF5B35"
    static let defaultOverTarget = "#F6B93B"

    static let defaults = WidgetTheme(colors: nil)

    init(colors: WidgetColors?) {
        background = Color(hex: colors?.background ?? Self.defaultBackground)
        text = Color(hex: colors?.text ?? Self.defaultText)
        textMuted = Color(hex: colors?.textMuted ?? Self.defaultTextMuted)
        textDim = Color(hex: colors?.text ?? Self.defaultText).opacity(0.45)
        accent = Color(hex: colors?.accent ?? Self.defaultAccent)
        overTarget = Color(hex: colors?.overTarget ?? Self.defaultOverTarget)
    }
}

extension Color {
    /// Minimal #RRGGBB initializer — widget extensions have a tight memory ceiling, so no colour
    /// library. A malformed value never crashes a render: it draws white.
    init(hex: String) {
        var hexString = hex.trimmingCharacters(in: .whitespacesAndNewlines)
        hexString.removeAll { $0 == "#" }

        var rgb: UInt64 = 0
        Scanner(string: hexString).scanHexInt64(&rgb)

        if hexString.count == 6 {
            self.init(
                red: Double((rgb & 0xFF0000) >> 16) / 255,
                green: Double((rgb & 0x00FF00) >> 8) / 255,
                blue: Double(rgb & 0x0000FF) / 255
            )
        } else {
            self.init(red: 1, green: 1, blue: 1)
        }
    }
}
