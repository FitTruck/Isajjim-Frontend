Pod::Spec.new do |s|
  s.name = 'GlassTabBar'
  s.version = '1.0.0'
  s.summary = 'iOS 기본 메뉴바를 화면 위에 띄우는 앱 내부 모듈'
  s.homepage = 'https://github.com/FitTruck/Isajjim-Frontend'
  s.license = 'UNLICENSED'
  s.author = 'FitTruck'
  s.source = { :git => '' }
  s.platform = :ios, '15.1'
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '**/*.swift'
  s.resource_bundles = { 'GlassTabBarIcons' => ['icons/*.png'] }
  s.dependency 'ExpoModulesCore'
end
