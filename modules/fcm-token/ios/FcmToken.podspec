Pod::Spec.new do |s|
  s.name = 'FcmToken'
  s.version = '1.0.0'
  s.summary = 'APNs 기기 토큰을 FCM 토큰으로 바꾸는 앱 내부 모듈'
  s.homepage = 'https://github.com/FitTruck/Isajjim-Frontend'
  s.license = 'UNLICENSED'
  s.author = 'FitTruck'
  s.source = { :git => '' }
  s.platform = :ios, '15.1'
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '**/*.swift'
  s.dependency 'ExpoModulesCore'
  s.dependency 'FirebaseMessaging', '~> 12.0'
end
