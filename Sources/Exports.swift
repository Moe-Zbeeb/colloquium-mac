import Foundation

struct ExportPart: Sendable {
  let name: String?
  let content: String
  let encoded: Bool

  func writeAsset(in directory: URL) throws {
    guard let name,
      ["slides.md", "theme.css", "README.md"].contains(name)
        || name.range(of: "^assets/[a-zA-Z0-9][a-zA-Z0-9._-]+$", options: .regularExpression) != nil
    else { throw AppError("Invalid file name in the source bundle.") }
    let destination = directory.appendingPathComponent(name)
    if encoded {
      guard let comma = content.firstIndex(of: ","),
        let bytes = Data(base64Encoded: String(content[content.index(after: comma)...]))
      else { throw AppError("Missing asset \(name)") }
      try bytes.write(to: destination, options: .withoutOverwriting)
    } else {
      try Data(content.utf8).write(to: destination, options: .withoutOverwriting)
    }
  }
}

enum ExportFiles {
  static func write(
    _ kind: String, to url: URL, next: @MainActor () async throws -> ExportPart?
  ) async throws {
    let fm = FileManager.default
    let temp = url.deletingLastPathComponent().appendingPathComponent(
      ".\(UUID().uuidString).\(kind)")
    defer { try? fm.removeItem(at: temp) }
    if kind == "zip" {
      let folder = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
      defer { try? fm.removeItem(at: folder) }
      try fm.createDirectory(
        at: folder.appendingPathComponent("assets"), withIntermediateDirectories: true)
      while let part = try await next() {
        try autoreleasepool { try part.writeAsset(in: folder) }
      }
      try compress(folder, to: temp)
    } else {
      try Data().write(to: temp, options: .withoutOverwriting)
      let handle = try FileHandle(forWritingTo: temp)
      do {
        while let part = try await next() {
          try autoreleasepool { try handle.write(contentsOf: Data(part.content.utf8)) }
        }
        try handle.close()
      } catch {
        try? handle.close()
        throw error
      }
    }
    guard let size = try temp.resourceValues(forKeys: [.fileSizeKey]).fileSize, size > 0 else {
      throw AppError("The document is empty. The original file has been kept.")
    }
    if fm.fileExists(atPath: url.path) {
      guard try url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true else {
        throw AppError("Choose a regular file for the export.")
      }
      _ = try fm.replaceItemAt(url, withItemAt: temp)
    } else {
      try fm.moveItem(at: temp, to: url)
    }
  }

  private static func compress(_ folder: URL, to temp: URL) throws {
    let task = Process()
    task.currentDirectoryURL = folder
    task.executableURL = URL(fileURLWithPath: "/usr/bin/zip")
    task.arguments = ["-q", "-r", "-1", temp.path, "slides.md", "theme.css", "README.md", "assets"]
    try task.run()
    task.waitUntilExit()
    guard task.terminationStatus == 0 else {
      throw AppError("Could not create the source archive.")
    }
  }
}

extension Studio {
  func transfer(_ kind: String, to file: URL) async throws {
    _ = try await js("studio.beginTransfer(kind)", ["kind": kind])
    do {
      try await ExportFiles.write(kind, to: file) {
        guard let part = try await self.js("return studio.nextPart()") as? [String: Any] else {
          throw AppError("The file transfer was interrupted.")
        }
        if part["done"] as? Bool == true { return nil }
        guard let content = part["content"] as? String else {
          throw AppError("The editor returned an incomplete file.")
        }
        return ExportPart(
          name: part["name"] as? String, content: content,
          encoded: part["encoded"] as? Bool ?? false)
      }
    } catch {
      _ = try? await js("studio.endTransfer()")
      throw error
    }
    _ = try await js("studio.endTransfer()")
  }
}
