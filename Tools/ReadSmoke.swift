import Foundation

extension Studio {
  func checkOpening(in directory: URL) async throws {
    let file = directory.appendingPathComponent("Boundary-\(UUID().uuidString).html")
    defer { try? fm.removeItem(at: file) }
    guard let snapshot = try await js("return studio.snapshot()") as? String else {
      throw AppError("No sample available")
    }
    let split = String(repeating: " ", count: 512 * 1024 - 1)
    let prefix = split + "🧑🏽‍🔬<script>window.importScriptRan=true</script>"
    let document =
      prefix + "<script type=\"application/json\" id=\"saved\">" + snapshot + "</script>"
    try document.write(to: file, atomically: true, encoding: .utf8)
    try await load(file)
    guard
      try await js(
        "return !window.importScriptRan && studio.canAct() && studio.snapshot()===original",
        ["original": snapshot]) as? Bool == true
    else {
      throw AppError("The editable HTML import changed the deck.")
    }
    try (Data(split.utf8) + Data([0xf0, 0x9f])).write(to: file)
    do {
      try await load(file)
      throw AppError("A partial UTF-8 sequence was accepted.")
    } catch let error as AppError where error.message.contains("UTF-8") {}
    guard
      try await js(
        "return studio.canAct() && !document.body.inert && studio.snapshot()===original",
        ["original": snapshot]) as? Bool == true
    else {
      throw AppError("A failed import changed the original.")
    }
    print("Verified streamed UTF-8 boundaries, safe HTML extraction and failed-open recovery")
  }
}
