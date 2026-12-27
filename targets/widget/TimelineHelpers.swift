// TimelineHelpers.swift
//
// nextLocalMidnight is local and recomputed every timeline generation — never cached across a DST
// boundary, never a fixed +86400 s offset. (FormX's helper, unchanged.)

import Foundation

enum WidgetTimelineClock {
    static func nextLocalMidnight(after date: Date) -> Date {
        let calendar = Calendar.current
        let startOfToday = calendar.startOfDay(for: date)
        return calendar.date(byAdding: .day, value: 1, to: startOfToday) ?? date.addingTimeInterval(86400)
    }

    /// The local calendar day of `date` as YYYY-MM-DD — the same form the app writes (lib/ids localToday).
    static func localDay(_ date: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}
