import ExpoModulesCore
import FirebaseCore
import FirebaseMessaging

public class FcmTokenModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FcmToken")

    AsyncFunction("fromApnsToken") { (hex: String) async throws -> String in
      guard let apnsToken = Data(hexString: hex) else { throw InvalidApnsTokenException() }
      let messaging = Self.messaging
      messaging.apnsToken = apnsToken
      return try await messaging.token()
    }
  }

  // configure를 두 번 부르면 앱이 종료되므로, 한 번만 실행되는 static 초기화에 둔다.
  private static let messaging: Messaging = {
    FirebaseApp.configure()
    return Messaging.messaging()
  }()
}

private final class InvalidApnsTokenException: Exception {
  override var reason: String { "APNs 토큰이 16진수 문자열이 아닙니다." }
}

private extension Data {
  init?(hexString: String) {
    let digits = hexString.compactMap(\.hexDigitValue)
    guard !digits.isEmpty, digits.count == hexString.count, digits.count.isMultiple(of: 2) else { return nil }
    self.init(stride(from: 0, to: digits.count, by: 2).map { UInt8(digits[$0] * 16 + digits[$0 + 1]) })
  }
}
