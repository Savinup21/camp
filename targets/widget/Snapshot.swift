// Snapshot.swift
//
// Codable mirror of the WidgetSnapshot contract in src/widgets/snapshot.ts. This struct tree is the
// entire data path into the widget: native code reads this file and draws it, nothing else.
// JSON keys are snake_case; the CodingKeys only bridge naming.

import Foundation

struct WidgetSnapshot: Codable {
    let version: Int
    let updatedAt: String
    /// The local day (YYYY-MM-DD) the nutrition numbers belong to. After midnight the widget shows a
    /// fresh day instead of yesterday's totals.
    let date: String
    let nutrition: NutritionSummary?
    /// The app's current palette (it follows the sport or the athlete's pick). Optional: any missing
    /// colour falls back to Camp's default palette.
    let theme: WidgetColors?

    enum CodingKeys: String, CodingKey {
        case version
        case updatedAt = "updated_at"
        case date, nutrition, theme
    }
}

/// Targets are null for free accounts (Camp's training-sized budget and macro targets are Pro) and
/// when there is no body weight to size them — the widget then shows what was eaten, no fill.
struct NutritionSummary: Codable {
    let caloriesConsumed: Double
    let caloriesTarget: Double?
    let proteinG: Double
    let proteinTargetG: Double?
    let carbsG: Double
    let carbsTargetG: Double?
    let fatG: Double
    let fatTargetG: Double?

    enum CodingKeys: String, CodingKey {
        case caloriesConsumed = "calories_consumed"
        case caloriesTarget = "calories_target"
        case proteinG = "protein_g"
        case proteinTargetG = "protein_target_g"
        case carbsG = "carbs_g"
        case carbsTargetG = "carbs_target_g"
        case fatG = "fat_g"
        case fatTargetG = "fat_target_g"
    }
}

struct WidgetColors: Codable {
    let background: String?
    let text: String?
    let textMuted: String?
    let accent: String?
    let overTarget: String?

    enum CodingKeys: String, CodingKey {
        case background, text, accent
        case textMuted = "text_muted"
        case overTarget = "over_target"
    }
}

/// Reads widget-snapshot.json from the App Group container written by src/widgets/writer.ts. Every
/// failure (no entitlement, no file, bad JSON, unknown version) returns nil and the widget renders its
/// neutral placeholder.
enum SnapshotLoader {
    static let appGroupId = "group.com.savinu.camp"
    private static let filename = "widget-snapshot.json"
    private static let supportedVersion = 1

    static func load() -> WidgetSnapshot? {
        guard let containerURL = FileManager.default.containerURL(
            forSecurityApplicationGroupIdentifier: appGroupId
        ) else {
            return nil
        }
        let fileURL = containerURL.appendingPathComponent(filename)
        guard let data = try? Data(contentsOf: fileURL) else { return nil }
        guard let snapshot = try? JSONDecoder().decode(WidgetSnapshot.self, from: data) else {
            return nil
        }
        guard snapshot.version == supportedVersion else { return nil }
        return snapshot
    }
}
