import ExpoModulesCore

struct TabRecord: Record, Equatable {
  @Field var title = ""
  @Field var icon = ""
  @Field var badge: String?
  @Field var label = ""

  static func == (a: TabRecord, b: TabRecord) -> Bool {
    a.title == b.title && a.icon == b.icon && a.badge == b.badge && a.label == b.label
  }
}

public class GlassTabBarModule: Module {
  public func definition() -> ModuleDefinition {
    Name("GlassTabBar")

    View(GlassTabBarView.self) {
      Events("onSelectTab")
      Prop("tint") { (view: GlassTabBarView, tint: UIColor) in view.tint = tint }
      Prop("tabs") { (view: GlassTabBarView, tabs: [TabRecord]) in view.tabs = tabs }
      Prop("selectedIndex") { (view: GlassTabBarView, index: Int) in view.selectedIndex = index }
      OnViewDidUpdateProps { view in view.update() }
    }
  }
}
