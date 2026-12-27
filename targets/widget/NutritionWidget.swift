// NutritionWidget.swift
//
// FormX's nutrition widget, ported to Camp (2026-12-27). systemSmall (calorie ring) and systemMedium
// (ring + protein / carbs / fat bars). Static configuration — nothing to set up.
//
// NO business logic: consumed / target / grams come verbatim off the snapshot (src/widgets/snapshot.ts,
// which reads the same NutritionDay the Fuel tab draws). The only computation here is presentation —
// how to draw a ratio, never a calorie or macro total or a goal.
//
// Ring rules (FormX §7.3, kept):
//   - The stroke never wraps past a full circle when consumed > target (wrapping reads as "starting
//     over"); the % label is NOT clamped, so 112% reads "112%".
//   - Over 100% the stroke (and in M the macro bar) shifts from accent to the amber over-target colour
//     — a state, not a verdict. No judgment language, no red.
//   - No target (free account, or no body weight) → the eaten number only, no fill over a faint
//     track, caption "eaten today". Same per macro in M: grams only.
//
// Day rollover (Camp addition): the snapshot carries the day its numbers belong to. An entry drawn on
// a later day shows a fresh day (0 eaten, no target) until the app writes again, instead of
// yesterday's totals.

import SwiftUI
import WidgetKit

// MARK: - Deep link

enum NutritionDeepLink {
    /// Opens the Fuel tab (expo-router: camp://fuel → /fuel).
    static let url = URL(string: "camp://fuel")!
}

// MARK: - Timeline

struct NutritionEntry: TimelineEntry {
    let date: Date
    let snapshot: WidgetSnapshot?
}

struct NutritionProvider: TimelineProvider {
    func placeholder(in context: Context) -> NutritionEntry {
        NutritionEntry(date: Date(), snapshot: nil)
    }

    func getSnapshot(in context: Context, completion: @escaping (NutritionEntry) -> Void) {
        completion(NutritionEntry(date: Date(), snapshot: SnapshotLoader.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<NutritionEntry>) -> Void) {
        let snapshot = SnapshotLoader.load()
        let now = Date()
        let midnight = WidgetTimelineClock.nextLocalMidnight(after: now)

        // FormX: now / +2h / +4h keeps it warm through the day; real updates arrive through an explicit
        // reload when the app writes a new snapshot. Camp adds an entry AT midnight so the day rollover
        // draws on time.
        let dates = [now, now.addingTimeInterval(2 * 3600), now.addingTimeInterval(4 * 3600)].filter { $0 < midnight } + [midnight]
        let entries = dates.map { NutritionEntry(date: $0, snapshot: snapshot) }
        completion(Timeline(entries: entries, policy: .after(midnight)))
    }
}

// MARK: - Calorie ring (shared S/M)

struct CalorieRingView: View {
    let consumed: Double
    let target: Double?
    let theme: WidgetTheme
    var diameter: CGFloat = 86
    var lineWidth: CGFloat = 9

    // PRESENTATION ONLY: how to draw the ratio the app already produced.
    private var rawRatio: Double? {
        guard let target, target > 0 else { return nil }
        return consumed / target
    }

    private var isOverTarget: Bool { (rawRatio ?? 0) > 1 }

    /// Stroke fraction — clamped to a full circle (never wraps).
    private var strokeFraction: CGFloat {
        guard let rawRatio else { return 0 }
        return CGFloat(min(rawRatio, 1.0))
    }

    /// Label percent — deliberately unclamped, so the number stays honest.
    private var percentLabel: String {
        guard let rawRatio else { return "" }
        return "\(Int((rawRatio * 100).rounded()))%"
    }

    private var ringColor: Color {
        isOverTarget ? theme.overTarget : theme.accent
    }

    var body: some View {
        ZStack {
            // Track: always present, including the no-target case.
            Circle()
                .stroke(theme.textDim.opacity(0.25), lineWidth: lineWidth)

            if target != nil {
                Circle()
                    .trim(from: 0, to: strokeFraction)
                    .stroke(ringColor, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }

            VStack(spacing: 2) {
                Text("\(Int(consumed.rounded()))")
                    .font(.headline.weight(.bold))
                    .foregroundStyle(theme.text)
                    .lineLimit(1)
                    .minimumScaleFactor(0.4)
                if let target {
                    Text("/ \(Int(target.rounded()))")
                        .font(.system(size: 10))
                        .foregroundStyle(theme.textMuted)
                    Text(percentLabel)
                        .font(.system(size: 10, weight: .semibold))
                        .foregroundStyle(ringColor)
                } else {
                    Text("eaten today")
                        .font(.system(size: 9))
                        .foregroundStyle(theme.textMuted)
                        .multilineTextAlignment(.center)
                }
            }
            // Keep the readout inside the ring's inner diameter so 4-digit numbers scale, not overlap.
            .frame(width: diameter - lineWidth * 2 - 8)
        }
        .frame(width: diameter, height: diameter)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(accessibilityText)
    }

    private var accessibilityText: String {
        let eaten = Int(consumed.rounded())
        guard let target else { return "\(eaten) calories eaten today" }
        return "\(eaten) of \(Int(target.rounded())) calories, \(percentLabel)"
    }
}

// MARK: - Macro bar (M only)

struct MacroBarView: View {
    let label: String
    let grams: Double
    let targetGrams: Double?
    let theme: WidgetTheme

    private var rawRatio: Double? {
        guard let targetGrams, targetGrams > 0 else { return nil }
        return grams / targetGrams
    }

    private var isOverTarget: Bool { (rawRatio ?? 0) > 1 }

    /// Fill fraction — clamped, same never-wrap rule as the ring.
    private var fillFraction: CGFloat {
        guard let rawRatio else { return 0 }
        return CGFloat(min(rawRatio, 1.0))
    }

    private var barColor: Color {
        isOverTarget ? theme.overTarget : theme.accent
    }

    /// "Xg / Yg"; no target → "Xg".
    private var valueLabel: String {
        let g = "\(Int(grams.rounded()))g"
        guard let targetGrams else { return g }
        return "\(g) / \(Int(targetGrams.rounded()))g"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack {
                Text(label.uppercased())
                    .font(.system(size: 9, weight: .semibold))
                    .foregroundStyle(theme.textMuted)
                    .lineLimit(1)
                Spacer(minLength: 4)
                Text(valueLabel)
                    .font(.system(size: 9, weight: .medium))
                    .foregroundStyle(theme.textMuted)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
            }
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule()
                        .fill(theme.textDim.opacity(0.20))
                    if targetGrams != nil {
                        Capsule()
                            .fill(barColor)
                            .frame(width: geo.size.width * fillFraction)
                    }
                }
            }
            .frame(height: 5)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(label), \(valueLabel)")
    }
}

// MARK: - Small (S): the ring

struct NutritionSmallView: View {
    let nutrition: NutritionSummary
    let theme: WidgetTheme

    var body: some View {
        VStack {
            CalorieRingView(consumed: nutrition.caloriesConsumed, target: nutrition.caloriesTarget, theme: theme)
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .widgetURL(NutritionDeepLink.url)
    }
}

// MARK: - Medium (M): ring + 3 macro bars

struct NutritionMediumView: View {
    let nutrition: NutritionSummary
    let theme: WidgetTheme

    var body: some View {
        HStack(spacing: 14) {
            CalorieRingView(
                consumed: nutrition.caloriesConsumed,
                target: nutrition.caloriesTarget,
                theme: theme,
                diameter: 72,
                lineWidth: 8
            )
            VStack(alignment: .leading, spacing: 9) {
                MacroBarView(label: "Protein", grams: nutrition.proteinG, targetGrams: nutrition.proteinTargetG, theme: theme)
                MacroBarView(label: "Carbs", grams: nutrition.carbsG, targetGrams: nutrition.carbsTargetG, theme: theme)
                MacroBarView(label: "Fat", grams: nutrition.fatG, targetGrams: nutrition.fatTargetG, theme: theme)
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        .widgetURL(NutritionDeepLink.url)
    }
}

// MARK: - Not set up yet

/// WidgetKit can't hide a widget from the gallery at runtime, so before onboarding the widget shows a
/// neutral card — no fabricated 0/0 ring, no error state. (FormX's gallery-gate card.)
struct NutritionSetupCard: View {
    let theme: WidgetTheme

    var body: some View {
        VStack(spacing: 6) {
            Text("Camp")
                .font(.headline)
                .foregroundStyle(theme.text)
            Text("Open Camp to start logging food")
                .font(.caption)
                .foregroundStyle(theme.textMuted)
                .multilineTextAlignment(.center)
                .lineLimit(2)
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .widgetURL(NutritionDeepLink.url)
    }
}

// MARK: - Widget

struct NutritionWidgetEntryView: View {
    @Environment(\.widgetFamily) private var family
    let entry: NutritionEntry

    private var theme: WidgetTheme { WidgetTheme(colors: entry.snapshot?.theme) }

    /// The snapshot's numbers on their own day; a fresh, target-less day once the date has rolled over.
    private func forEntryDay(_ snapshot: WidgetSnapshot, _ n: NutritionSummary) -> NutritionSummary {
        if snapshot.date == WidgetTimelineClock.localDay(entry.date) { return n }
        return NutritionSummary(
            caloriesConsumed: 0, caloriesTarget: nil,
            proteinG: 0, proteinTargetG: nil,
            carbsG: 0, carbsTargetG: nil,
            fatG: 0, fatTargetG: nil
        )
    }

    var body: some View {
        Group {
            if let snapshot = entry.snapshot {
                if let n = snapshot.nutrition {
                    let nutrition = forEntryDay(snapshot, n)
                    switch family {
                    case .systemMedium:
                        NutritionMediumView(nutrition: nutrition, theme: theme)
                    default:
                        NutritionSmallView(nutrition: nutrition, theme: theme)
                    }
                } else {
                    NutritionSetupCard(theme: theme)
                }
            } else {
                PlaceholderView()
            }
        }
        .containerBackground(theme.background, for: .widget)
    }
}

struct NutritionWidget: Widget {
    static let kind = "CampNutritionWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: Self.kind, provider: NutritionProvider()) { entry in
            NutritionWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("Fuel")
        .description("Today's calories and macros at a glance.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
