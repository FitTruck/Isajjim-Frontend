import React
import UIKit

// Expo SDK 58로 올리면 ExpoAppSceneDelegate를 상속하는 것으로 바꿀 수 있다.
class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?

  private var appDelegate: AppDelegate? {
    UIApplication.shared.delegate as? AppDelegate
  }

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let windowScene = scene as? UIWindowScene else { return }
    guard let appDelegate, let factory = appDelegate.reactNativeFactory else {
      fatalError("AppDelegate가 reactNativeFactory를 만들기 전에 scene이 연결됐습니다.")
    }

    let window = UIWindow(windowScene: windowScene)
    self.window = window
    // react-native-reanimated가 키보드 위치를 계산할 때 AppDelegate의 window를 읽는다.
    appDelegate.window = window

    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions(from: connectionOptions))
  }

  func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
    URLContexts.forEach { _ = appDelegate?.application(.shared, open: $0.url) }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    _ = appDelegate?.application(.shared, continue: userActivity, restorationHandler: { _ in })
  }

  // scene 방식에서는 콜드 스타트 링크가 connectionOptions로만 오지만,
  // RCTLinkingManager의 getInitialURL은 launchOptions만 읽는다.
  private func launchOptions(
    from connectionOptions: UIScene.ConnectionOptions
  ) -> [UIApplication.LaunchOptionsKey: Any] {
    var options: [UIApplication.LaunchOptionsKey: Any] = [:]
    if let url = connectionOptions.urlContexts.first?.url {
      options[.url] = url
    }
    if let activity = connectionOptions.userActivities.first(where: {
      $0.activityType == NSUserActivityTypeBrowsingWeb
    }) {
      options[.userActivityDictionary] = [
        UIApplication.LaunchOptionsKey.userActivityType.rawValue: activity.activityType,
        "UIApplicationLaunchOptionsUserActivityKey": activity,
      ]
    }
    return options
  }
}
