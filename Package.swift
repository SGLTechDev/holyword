// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "BibleVerseApp",
    platforms: [.macOS(.v12)],
    targets: [
        .executableTarget(
            name: "BibleVerseApp",
            path: "Sources/BibleVerseApp"
        )
    ]
)
