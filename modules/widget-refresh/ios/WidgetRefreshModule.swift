// WidgetRefreshModule.swift
//
// Reload bridge only: it doesn't read the snapshot or touch the App Group. JS calls it after each
// snapshot write so WidgetKit redraws now instead of on its timeline budget. (FormX's module, iOS only.)

import ExpoModulesCore
import WidgetKit

public class WidgetRefreshModule: Module {
  public func definition() -> ModuleDefinition {
    Name("WidgetRefresh")

    Function("reloadAllTimelines") {
      WidgetCenter.shared.reloadAllTimelines()
    }

    Function("reloadTimelines") { (kind: String) in
      WidgetCenter.shared.reloadTimelines(ofKind: kind)
    }
  }
}
