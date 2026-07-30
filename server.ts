name: Build iOS app (unsigned IPA)

# Builds the ClaudeVision iPhone app on GitHub's free macOS runners,
# so you never need a Mac. Download the .ipa artifact when the run
# finishes and sideload it from Windows/Linux with Sideloadly.

on:
  workflow_dispatch: {}
  push:
    branches: [main, master]
    paths:
      - "ClaudeVision/ios/**"
      - ".github/workflows/build-ios.yml"

jobs:
  build:
    runs-on: macos-latest
    timeout-minutes: 60
    steps:
      - name: Check out repo
        uses: actions/checkout@v4

      - name: Show Xcode versions on this runner (debug aid)
        run: |
          ls /Applications | grep -i "xcode" || true
          xcodebuild -version

      - name: Install XcodeGen
        run: brew install xcodegen

      - name: Regenerate Xcode project from project.yml
        working-directory: ClaudeVision/ios
        run: xcodegen generate

      - name: Resolve Swift package dependencies (Meta DAT SDK)
        working-directory: ClaudeVision/ios
        run: |
          xcodebuild -project ClaudeVision.xcodeproj \
            -scheme ClaudeVision \
            -resolvePackageDependencies

      - name: Build for device, unsigned
        working-directory: ClaudeVision/ios
        run: |
          set -o pipefail
          xcodebuild -project ClaudeVision.xcodeproj \
            -scheme ClaudeVision \
            -configuration Release \
            -sdk iphoneos \
            -destination 'generic/platform=iOS' \
            -derivedDataPath build \
            CODE_SIGN_IDENTITY="" \
            CODE_SIGNING_REQUIRED=NO \
            CODE_SIGNING_ALLOWED=NO \
            build | tee xcodebuild.log | tail -50

      - name: Package .app into unsigned .ipa
        working-directory: ClaudeVision/ios
        run: |
          APP_PATH=$(find build/Build/Products -name "*.app" -type d | head -1)
          echo "Packaging: $APP_PATH"
          mkdir -p Payload
          cp -R "$APP_PATH" Payload/
          zip -qry ClaudeVision-unsigned.ipa Payload
          ls -la ClaudeVision-unsigned.ipa

      - name: Upload IPA artifact
        uses: actions/upload-artifact@v4
        with:
          name: ClaudeVision-unsigned-ipa
          path: ClaudeVision/ios/ClaudeVision-unsigned.ipa
          retention-days: 30

      - name: Upload build log on failure
        if: failure()
        uses: actions/upload-artifact@v4
        with:
          name: build-log
          path: ClaudeVision/ios/xcodebuild.log
          retention-days: 7
