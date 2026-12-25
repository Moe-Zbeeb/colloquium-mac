import Foundation

struct SourceArchive: Decodable {
  let markdown: String
  let theme: String
  let guide: String
  let images: [String: String]
  let notices: [String: String]
}

enum ExportFiles {
  static func deliver(_ temporary: URL, _ url: URL) throws {
    if FileManager.default.fileExists(atPath: url.path) {
      _ = try FileManager.default.replaceItemAt(url, withItemAt: temporary)
    } else {
      try FileManager.default.moveItem(at: temporary, to: url)
    }
  }

  static func html(_ document: String, to url: URL) throws {
    try Data(document.utf8).write(to: url, options: .atomic)
  }

  static func zip(_ manifest: String, to url: URL) throws {
    let archive = try JSONDecoder().decode(SourceArchive.self, from: Data(manifest.utf8))
    let fm = FileManager.default
    let folder = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
    let temp = url.deletingLastPathComponent().appendingPathComponent(".\(UUID().uuidString).zip")
    let assets = folder.appendingPathComponent("assets")
    try fm.createDirectory(at: assets, withIntermediateDirectories: true)
    defer {
      try? fm.removeItem(at: temp)
      try? fm.removeItem(at: folder)
    }
    for (name, content) in [
      "slides.md": archive.markdown, "theme.css": archive.theme, "README.md": archive.guide,
    ] {
      try content.write(to: folder.appendingPathComponent(name), atomically: false, encoding: .utf8)
    }
    func target(_ name: String) throws -> URL {
      guard name.range(of: "^[a-zA-Z0-9][a-zA-Z0-9._-]+$", options: .regularExpression) != nil
      else { throw AppError("Invalid file name in the source bundle.") }
      return assets.appendingPathComponent(name)
    }
    for (name, content) in archive.notices {
      try content.write(to: target(name), atomically: false, encoding: .utf8)
    }
    for (name, content) in archive.images {
      let destination = try target(name)
      if let comma = content.firstIndex(of: ","),
        let bytes = Data(base64Encoded: String(content[content.index(after: comma)...]))
      {
        try bytes.write(to: destination)
      } else {
        throw AppError("Missing asset \(name)")
      }
    }
    let task = Process()
    task.currentDirectoryURL = folder
    task.executableURL = URL(fileURLWithPath: "/usr/bin/zip")
    task.arguments = ["-q", "-r", "-1", temp.path, "slides.md", "theme.css", "README.md", "assets"]
    try task.run()
    task.waitUntilExit()
    guard task.terminationStatus == 0 else {
      throw AppError("Could not create the source archive.")
    }
    try deliver(temp, url)
  }
}
