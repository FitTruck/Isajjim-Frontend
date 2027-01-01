import ExpoModulesCore
import UIKit

final class GlassTabBarView: ExpoView, UITabBarDelegate {
  /// UITabBar가 유리 판 양옆에 두는 여백. 그만큼 넓혀 판이 이 뷰를 꽉 채우게 한다.
  private static let platterInset: CGFloat = 21
  private static let icons = Bundle(for: GlassTabBarView.self)
    .url(forResource: "GlassTabBarIcons", withExtension: "bundle").flatMap(Bundle.init(url:))

  let onSelectTab = EventDispatcher()
  var tint = UIColor.label
  var tabs: [TabRecord] = []
  var selectedIndex = 0

  private let bar = UITabBar()
  private var shownTabs: [TabRecord] = []
  private var shownIndex: Int?
  /// 눌렀지만 아직 앱 화면에 반영되지 않은 메뉴
  private var pendingIndex: Int?
  private var revert: DispatchWorkItem?

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    bar.delegate = self
    bar.overrideUserInterfaceStyle = .light
    addSubview(bar)
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let width = bounds.width + 2 * Self.platterInset
    bar.frame = CGRect(x: -Self.platterInset, y: 0, width: width,
                       height: bar.sizeThatFits(CGSize(width: width, height: bounds.height)).height)
  }

  func update() {
    bar.tintColor = tint
    let rebuild = shownTabs.map(\.icon) != tabs.map(\.icon)
    let items = rebuild ? tabs.enumerated().map { index, tab in
      UITabBarItem(title: tab.title, image: UIImage(named: tab.icon, in: Self.icons, with: nil)?.withRenderingMode(.alwaysTemplate), tag: index)
    } : bar.items ?? []
    if shownTabs != tabs { zip(items, tabs).forEach { apply($1, to: $0) } }
    // iOS 26에서는 메뉴를 붙인 뒤 글꼴을 바꾸면 글자가 아래로 밀리고 잘린다. 글꼴까지 정한 뒤에 붙인다.
    if rebuild {
      bar.items = items
      shownIndex = nil
    }
    shownTabs = tabs
    if pendingIndex == selectedIndex { clearPending() }
    // 연달아 누르면 앞서 누른 메뉴가 늦게 반영된다. 그때 선택을 바꾸면 마지막에 누른 메뉴에서 튕긴다.
    if pendingIndex == nil, shownIndex != selectedIndex { showSelection() }
  }

  func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
    clearPending()
    pendingIndex = item.tag
    // 로그인 화면으로 가는 등 메뉴가 실제로 바뀌지 않으면 원래 메뉴로 돌려놓는다.
    let work = DispatchWorkItem { [weak self] in
      self?.clearPending()
      self?.showSelection()
    }
    revert = work
    DispatchQueue.main.asyncAfter(deadline: .now() + 1, execute: work)
    onSelectTab(["index": item.tag])
  }

  private func clearPending() {
    revert?.cancel()
    revert = nil
    pendingIndex = nil
  }

  private func showSelection() {
    shownIndex = selectedIndex
    guard let items = bar.items, items.indices.contains(selectedIndex) else { return }
    if bar.selectedItem !== items[selectedIndex] { bar.selectedItem = items[selectedIndex] }
  }

  private func apply(_ tab: TabRecord, to item: UITabBarItem) {
    item.title = tab.title
    item.accessibilityLabel = tab.label
    item.badgeValue = tab.badge
    item.badgeColor = tint
    guard let font = UIFont(name: "Pretendard-Medium", size: 12) else { return }
    item.setTitleTextAttributes([.font: font], for: .normal)
    item.setTitleTextAttributes([.font: font], for: .selected)
  }
}
