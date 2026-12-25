import AppKit
import Foundation
import UniformTypeIdentifiers

enum MarkdownFormat: String {
  case html
  case pptx

  var name: String { self == .html ? "HTML" : "PowerPoint" }
}

struct MarkdownTools {
  let directory: URL
  var executable: URL { directory.appendingPathComponent("colloquium") }
  var shellCommand: String {
    "'" + executable.path.replacingOccurrences(of: "'", with: "'\\''") + "'"
  }

  func copyExamples(to parent: URL) throws -> URL {
    let manager = FileManager.default
    var target = parent.appendingPathComponent("Colloquium Examples", isDirectory: true)
    var number = 2
    while manager.fileExists(atPath: target.path) {
      target = parent.appendingPathComponent("Colloquium Examples \(number)", isDirectory: true)
      number += 1
    }
    let scratch = parent.appendingPathComponent(".\(UUID().uuidString)", isDirectory: true)
    defer { try? manager.removeItem(at: scratch) }
    try manager.copyItem(at: directory.appendingPathComponent("examples"), to: scratch)
    try manager.copyItem(
      at: directory.appendingPathComponent("LICENSE"), to: scratch.appendingPathComponent("LICENSE")
    )
    try manager.copyItem(
      at: directory.appendingPathComponent("README.md"),
      to: scratch.appendingPathComponent("README.md"))
    try manager.moveItem(at: scratch, to: target)
    return target
  }

  func output(_ source: URL, as format: MarkdownFormat) -> URL {
    source.deletingPathExtension().appendingPathExtension(format.rawValue)
  }

  func build(_ source: URL, as format: MarkdownFormat, replace: Bool) throws -> URL {
    let manager = FileManager.default
    guard source.isFileURL, ["md", "markdown"].contains(source.pathExtension.lowercased()),
      try source.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true
    else { throw AppError("Choose a Markdown file ending in .md or .markdown.") }
    let destination = output(source, as: format)
    let parent = source.deletingLastPathComponent()
    let scratch = parent.appendingPathComponent(".\(UUID().uuidString)", isDirectory: true)
    try manager.createDirectory(at: scratch, withIntermediateDirectories: false)
    defer { try? manager.removeItem(at: scratch) }
    let result = scratch.appendingPathComponent(destination.lastPathComponent)
    let log = scratch.appendingPathComponent("build.log")
    try Data().write(to: log)
    let handle = try FileHandle(forWritingTo: log)
    defer { try? handle.close() }
    let process = Process()
    process.currentDirectoryURL = parent
    process.executableURL = executable
    process.arguments =
      format == .html
      ? ["build", source.path, "-o", scratch.path]
      : ["export", source.path, "--pptx", "-o", result.path]
    process.standardOutput = handle
    process.standardError = handle
    process.standardInput = FileHandle.nullDevice
    let finished = DispatchSemaphore(value: 0)
    process.terminationHandler = { _ in finished.signal() }
    try process.run()
    guard finished.wait(timeout: .now() + 120) == .success else {
      if process.isRunning { process.terminate() }
      process.waitUntilExit()
      throw AppError(
        "The Markdown build took over two minutes. Check the deck and its linked files.")
    }
    guard process.terminationStatus == 0,
      let size = try? result.resourceValues(forKeys: [.fileSizeKey]).fileSize, size > 0
    else {
      let message = (try? String(contentsOf: log, encoding: .utf8))?.split(separator: "\n").last
      let reason = message.map { String($0.prefix(400)) } ?? "Check the Markdown and linked assets."
      throw AppError("Couldn’t build \(source.lastPathComponent).\n\n\(reason)")
    }
    if replace && manager.fileExists(atPath: destination.path) {
      let info = try destination.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey])
      guard info.isRegularFile == true, info.isSymbolicLink != true else {
        throw AppError("Choose another name for the file at \(destination.lastPathComponent).")
      }
      _ = try manager.replaceItemAt(destination, withItemAt: result)
    } else {
      try manager.moveItem(at: result, to: destination)
    }
    return destination
  }
}

extension Studio {
  var markdownTools: MarkdownTools {
    MarkdownTools(directory: resources.appendingPathComponent("CLI"))
  }

  func copyExamples() async throws {
    let panel = NSOpenPanel()
    panel.canChooseDirectories = true
    panel.canChooseFiles = false
    panel.canCreateDirectories = true
    panel.prompt = "Copy Examples"
    panel.message = "Choose a folder for eight editable Colloquium Markdown projects."
    guard panel.runModal() == .OK, let parent = panel.url else { return }
    let tools = markdownTools
    let target = try await Task.detached(priority: .userInitiated) {
      try tools.copyExamples(to: parent)
    }.value
    let example = target.appendingPathComponent("hello/hello.md")
    defaults.set(example.deletingLastPathComponent().path, forKey: "lastMarkdownFolder")
    NSWorkspace.shared.activateFileViewerSelecting([example])
  }

  func buildMarkdown(as format: MarkdownFormat) async throws {
    let panel = NSOpenPanel()
    panel.canChooseDirectories = false
    panel.allowedContentTypes = ["md", "markdown"].compactMap { UTType(filenameExtension: $0) }
    panel.directoryURL = defaults.string(forKey: "lastMarkdownFolder").map {
      URL(fileURLWithPath: $0)
    }
    panel.prompt = "Build \(format.name)"
    panel.message = "Choose a trusted Markdown file. The \(format.name) file will appear beside it."
    guard panel.runModal() == .OK, let source = panel.url else { return }
    let tools = markdownTools
    let destination = tools.output(source, as: format)
    let replace = fm.fileExists(atPath: destination.path)
    if replace {
      let question = NSAlert()
      question.messageText = "Replace “\(destination.lastPathComponent)”?"
      question.informativeText =
        "Colloquium will replace the existing file after a successful build."
      question.addButton(withTitle: "Replace")
      question.addButton(withTitle: "Cancel").keyEquivalent = "\u{1b}"
      guard question.runModal() == .alertFirstButtonReturn else { return }
    }
    defaults.set(source.deletingLastPathComponent().path, forKey: "lastMarkdownFolder")
    window.title = "Building \(source.lastPathComponent)…"
    defer { syncTitle() }
    let result = try await Task.detached(priority: .userInitiated) {
      try tools.build(source, as: format, replace: replace)
    }.value
    NSWorkspace.shared.activateFileViewerSelecting([result])
  }

  func copyCommand() async throws {
    let board = NSPasteboard.general
    board.clearContents()
    guard board.setString(markdownTools.shellCommand, forType: .string) else {
      throw AppError("Couldn’t copy the CLI command.")
    }
    _ = try await js(
      "studio.notify('Copied the Colloquium command. Paste it in Terminal and add --help.')")
  }
}
