Pod::Spec.new do |s|
  s.name           = 'ExpoSistemDurumu'
  s.version        = '0.1.0'
  s.summary        = 'Sistem durumu: dusuk guc modu, dusuk veri modu, ag ve sarj'
  s.description    = 'Sistem kosullarini salt okur; karar JS cekirdegindedir.'
  s.author         = 'Furkan ISIKAY'
  s.homepage       = 'https://github.com/furkanisikay/namazakisi'
  s.license        = { :type => 'GPL-3.0', :file => '../../../LICENSE' }
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: 'https://github.com/furkanisikay/namazakisi' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'MetricKit'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "**/*.{h,m,mm,swift,hpp,cpp}"
end
