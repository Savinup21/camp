// Camp widget extension — bundle root.
//
// This target holds NO business logic: every widget reads widget-snapshot.json from the App Group
// (Snapshot.swift) and draws what the app wrote (src/widgets/snapshot.ts). Ported from FormX's
// widget bundle; only the nutrition widget comes across.
//
// PlaceholderView is the shared "snapshot missing / unreadable / version mismatch" fallback. It does
// not call .containerBackground itself — each entry view applies that once, at its outermost view.

import SwiftUI
import WidgetKit

struct PlaceholderView: View {
    var body: some View {
        VStack(spacing: 4) {
            Text("Camp")
                .font(.headline)
                .foregroundStyle(WidgetTheme.defaults.text)
            Text("Open the app to set up")
                .font(.caption2)
                .foregroundStyle(WidgetTheme.defaults.textMuted)
        }
    }
}

@main
struct CampWidgetBundle: WidgetBundle {
    var body: some Widget {
        NutritionWidget()
    }
}
