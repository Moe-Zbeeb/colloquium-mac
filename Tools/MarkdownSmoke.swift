import Foundation

extension Studio {
  func checkMarkdown() async throws {
    let tools = markdownTools
    try await Task.detached(priority: .userInitiated) {
      let manager = FileManager.default
      let parent = manager.temporaryDirectory.appendingPathComponent(
        "Test's copy – \(UUID().uuidString)")
      try manager.createDirectory(at: parent, withIntermediateDirectories: false)
      defer { try? manager.removeItem(at: parent) }
      let first = try tools.copyExamples(to: parent)
      let next = try tools.copyExamples(to: parent)
      guard first != next else { throw AppError("Copying twice must preserve the original.") }
      let guide = try String(contentsOf: first.appendingPathComponent("README.md"), encoding: .utf8)
      guard guide.contains("hello/hello.md") && guide.contains("⇧⌘B") else {
        throw AppError("Missing Markdown quick start.")
      }
      let input = first.appendingPathComponent("hello/hello.md")
      let html = try tools.build(input, as: .html, replace: false)
      let output = try String(contentsOf: html, encoding: .utf8)
      guard output.contains("Hello Colloquium"), output.contains("colloquium-reference") else {
        throw AppError("The Markdown example did not render.")
      }
      let pptx = try tools.build(input, as: .pptx, replace: false)
      guard try Data(contentsOf: pptx).starts(with: [0x50, 0x4b]) else {
        throw AppError("The PowerPoint file is invalid.")
      }
      try Data([0xff, 0xfe]).write(to: input)
      do {
        _ = try tools.build(input, as: .html, replace: true)
        throw AppError("An unreadable Markdown file should fail.")
      } catch let error as AppError where error.message.contains("Couldn’t build") {}
      guard try String(contentsOf: html, encoding: .utf8) == output else {
        throw AppError("A failed build changed a previously exported file.")
      }
      try "# Revised".write(to: input, atomically: true, encoding: .utf8)
      _ = try tools.build(input, as: .html, replace: true)
      guard try String(contentsOf: html, encoding: .utf8).contains("Revised") else {
        throw AppError("A successful build did not replace the file.")
      }
      let revised = try Data(contentsOf: html)
      try manager.removeItem(at: html)
      let other = parent.appendingPathComponent("other.html")
      try revised.write(to: other)
      try manager.createSymbolicLink(at: html, withDestinationURL: other)
      do {
        _ = try tools.build(input, as: .html, replace: true)
        throw AppError("A build followed a link.")
      } catch let error as AppError where error.message.contains("Choose another name") {}
      guard try Data(contentsOf: other) == revised else { throw AppError("Linked file changed.") }
      print("Verified example copies, Markdown builds, PowerPoint and safe replacement")
    }.value
  }
}
