#!/usr/bin/env bash
# Detect project type and commands. Prints KEY=value lines.
set -euo pipefail
WS="${1:-$(pwd)}"
WS="$(cd "$WS" && pwd)"
NAME="$(basename "$WS")"
TYPE="unknown"
RUN=""
TEST=""
BUILD=""
if [ -f "$WS/pubspec.yaml" ]; then
  TYPE="flutter"; RUN="flutter run"; TEST="flutter test"; BUILD="flutter build apk --release"
elif [ -f "$WS/package.json" ] && { [ -d "$WS/ios" ] || [ -d "$WS/android" ]; } && grep -q 'react-native' "$WS/package.json" 2>/dev/null; then
  TYPE="react-native"; RUN="npx react-native start"; TEST="npm test"; BUILD="npx react-native build-android"
elif ls "$WS"/*.xcodeproj >/dev/null 2>&1 || ls "$WS"/*.xcworkspace >/dev/null 2>&1; then
  TYPE="ios"; RUN="xcodebuild"; TEST="xcodebuild test"; BUILD="xcodebuild archive"
elif [ -f "$WS/build.gradle" ] || [ -f "$WS/build.gradle.kts" ] || [ -f "$WS/settings.gradle" ]; then
  TYPE="android"; RUN="./gradlew installDebug"; TEST="./gradlew test"; BUILD="./gradlew assembleRelease"
elif [ -f "$WS/pyproject.toml" ] || [ -f "$WS/requirements.txt" ] || [ -f "$WS/setup.py" ]; then
  TYPE="python"; RUN="python3"; TEST="pytest"; BUILD="python3 -m build"
elif [ -f "$WS/pom.xml" ]; then
  TYPE="java"; RUN="mvn -q exec:java"; TEST="mvn test"; BUILD="mvn package"
elif [ -f "$WS/go.mod" ]; then
  TYPE="go"; RUN="go run ."; TEST="go test ./..."; BUILD="go build"
elif [ -f "$WS/Cargo.toml" ]; then
  TYPE="rust"; RUN="cargo run"; TEST="cargo test"; BUILD="cargo build --release"
elif [ -f "$WS/package.json" ]; then
  TYPE="web"; RUN="npm start"; TEST="npm test"; BUILD="npm run build"
elif [ -f "$WS/index.html" ]; then
  TYPE="web-static"; RUN="open index.html"; TEST="echo no-unit-tests"; BUILD="echo static"
fi
signals=0
[ -f "$WS/pubspec.yaml" ] && signals=$((signals+1))
[ -f "$WS/package.json" ] && signals=$((signals+1))
[ -f "$WS/pyproject.toml" ] && signals=$((signals+1))
[ -f "$WS/pom.xml" ] && signals=$((signals+1))
if [ "$signals" -gt 1 ] && [ "$TYPE" != "flutter" ]; then
  TYPE="mixed"
fi
printf "WORKSPACE=%q\n" "$WS"
printf "PROJECT_NAME=%q\n" "$NAME"
printf "PROJECT_TYPE=%q\n" "$TYPE"
printf "RUN_CMD=%q\n" "$RUN"
printf "TEST_CMD=%q\n" "$TEST"
printf "BUILD_CMD=%q\n" "$BUILD"
