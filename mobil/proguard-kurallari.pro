# R8 koruma kuralları (mobil/hazirla.mjs bu dosyayı app/proguard-rules.pro olarak kopyalar).
# Çökme kayıtlarında satır numarası okunabilsin
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile

# Kendi yerel kodumuz: Capacitor eklentileri adıyla ve @PluginMethod yansımasıyla çağrılır
-keep class com.cizimatolyesi.** { *; }

# Capacitor köprüsü ve eklentileri (yansıma + JavascriptInterface)
-keep class com.getcapacitor.** { *; }
-keep class com.capacitorjs.** { *; }
-keep class * extends com.getcapacitor.Plugin { *; }
-keepclassmembers class * { @android.webkit.JavascriptInterface <methods>; }

# JNI: C++ tarafı Java sınıflarını ve alanlarını adıyla arar
-keep class org.opencv.** { *; }
-keep class ai.onnxruntime.** { *; }
-keep class com.google.ar.** { *; }
-keepclasseswithmembernames class * { native <methods>; }
-dontwarn org.opencv.**
-dontwarn ai.onnxruntime.**
-dontwarn com.google.ar.**
