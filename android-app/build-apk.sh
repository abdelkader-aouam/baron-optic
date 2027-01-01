#!/bin/bash
# بناء APK ديال Baron Optic بلا Gradle — aapt2 + javac + d8 + apksigner
# المفتاح وكلمة سره محليين فقط، ما يطلعوش لـGitHub ولا zip أبدا
set -e
cd "$(dirname "$0")"
TOOLS="$HOME/workspace/android-tools"
export JAVA_HOME="$TOOLS/jdk"
export PATH="$JAVA_HOME/bin:$PATH"
BT="$TOOLS/sdk/build-tools/34.0.0"
ANDROID_JAR="$TOOLS/sdk/platforms/android-34/android.jar"
OUT="$HOME/workspace/your_files/baron-optic-app"
VERSION_CODE="${VERSION_CODE:-5}"
VERSION_NAME="${VERSION_NAME:-1.4}"
mkdir -p build/classes build/assets "$OUT" ../public

# الواجهة وسط الـAPK (الخط والأيقونات والQR مضمنين، كتخدم بلا أنترنيت في وضع العينة)
rm -rf build/assets/* && cp -r ../public/* build/assets/
rm -f build/assets/baron-optic.apk

if [ ! -f baron-optic.keystore ]; then
  PASS=$(head -c 24 /dev/urandom | base64 | tr -d '/+=' | head -c 24)
  echo "$PASS" > .keystore-pass && chmod 600 .keystore-pass
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore baron-optic.keystore -alias baron-optic \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$PASS" -keypass "$PASS" \
    -dname "CN=Baron Optic, O=Baron, C=MA" >/dev/null 2>&1
  echo "keystore created"
fi
chmod 600 .keystore-pass
PASS=$(cat .keystore-pass)

rm -rf build/res.zip build/base.apk build/classes/* build/dex
mkdir -p build/dex
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/base.apk -I "$ANDROID_JAR" \
  --manifest AndroidManifest.xml \
  -A build/assets \
  --min-sdk-version 24 --target-sdk-version 34 \
  --version-code "$VERSION_CODE" --version-name "$VERSION_NAME" \
  build/res.zip
"$JAVA_HOME/bin/javac" -encoding UTF-8 -source 17 -target 17 -cp "$ANDROID_JAR" -d build/classes \
  $(find src -name "*.java")
"$BT/d8" --lib "$ANDROID_JAR" --min-api 24 --output build/dex \
  $(find build/classes -name '*.class')
cd build && cp base.apk unsigned.apk && zip -q unsigned.apk -j dex/classes.dex && cd ..
"$BT/zipalign" -f 4 build/unsigned.apk build/aligned.apk
"$BT/apksigner" sign --ks baron-optic.keystore --ks-pass "pass:$PASS" --key-pass "pass:$PASS" \
  --out "$OUT/baron-optic.apk" build/aligned.apk
cp "$OUT/baron-optic.apk" ../public/baron-optic.apk
"$BT/apksigner" verify --verbose "$OUT/baron-optic.apk" | head -4
"$BT/aapt2" dump badging "$OUT/baron-optic.apk" | head -6
unzip -l "$OUT/baron-optic.apk" | grep -E "assets/index.html|assets/app.js|classes.dex|ic_launcher"
ls -lh "$OUT/baron-optic.apk"
