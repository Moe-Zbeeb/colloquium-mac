import Foundation

enum DocumentReader {
  static func read(_ file: URL, receive: @MainActor (String) async throws -> Void) async throws {
    guard try file.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile == true else {
      throw AppError("Choose a presentation file.")
    }
    let handle = try FileHandle(forReadingFrom: file)
    defer { try? handle.close() }
    let invalid = AppError("The presentation is not valid UTF-8 text.")
    var pending = Data()
    while let block = try handle.read(upToCount: 512 * 1024), !block.isEmpty {
      var bytes = pending
      bytes.append(block)
      var text: String?
      for tail in 0...min(3, bytes.count) {
        if let value = String(data: bytes.dropLast(tail), encoding: .utf8) {
          pending = Data(bytes.suffix(tail))
          text = value
          break
        }
      }
      guard let text else { throw invalid }
      if !text.isEmpty { try await receive(text) }
    }
    guard pending.isEmpty else { throw invalid }
  }
}
