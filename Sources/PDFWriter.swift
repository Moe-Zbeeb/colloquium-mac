import CoreGraphics
import Foundation
import WebKit

@MainActor
final class SlidePDFWriter {
  private let webView: WKWebView
  private let pageRect = CGRect(x: 0, y: 0, width: 960, height: 540)
  private var exporting = false

  init(webView: WKWebView) {
    self.webView = webView
  }

  func export(to destination: URL, count: Int, completion: @escaping (Result<Void, Error>) -> Void)
  {
    guard !exporting, count > 0, destination.isFileURL else {
      completion(.failure(failure("A PDF export is already running or the deck is unavailable.")))
      return
    }
    exporting = true
    Task { @MainActor in
      let result: Result<Void, Error>
      do {
        try await write(to: destination, count: count)
        result = .success(())
      } catch {
        result = .failure(error)
      }
      exporting = false
      completion(result)
    }
  }

  private func write(to destination: URL, count: Int) async throws {
    let manager = FileManager.default
    let temporary = destination.deletingLastPathComponent().appendingPathComponent(
      ".\(UUID().uuidString).pdf")
    defer { try? manager.removeItem(at: temporary) }
    try await render(to: temporary, count: count)
    guard let pdf = CGPDFDocument(temporary as CFURL), pdf.numberOfPages == count,
      (1...count).allSatisfy({ pdf.page(at: $0)?.getBoxRect(.mediaBox) == pageRect })
    else {
      throw failure(
        "The exported PDF could not be verified. Check the available disk space and try again.")
    }
    if manager.fileExists(atPath: destination.path) {
      _ = try manager.replaceItemAt(destination, withItemAt: temporary)
    } else {
      try manager.moveItem(at: temporary, to: destination)
    }
  }

  private func render(to temporary: URL, count: Int) async throws {
    var box = pageRect
    guard let output = CGContext(temporary as CFURL, mediaBox: &box, nil) else {
      throw failure("Cannot create a PDF in the selected folder.")
    }
    defer { output.closePDF() }
    for index in 0..<count {
      let layout = try await webView.callAsyncJavaScript(
        "return await window.studio.printPage(index)",
        arguments: ["index": index], in: nil, contentWorld: .page
      )
      let description = layout as? [String: Any]
      let width = CGFloat(
        (description?["width"] as? NSNumber ?? layout as? NSNumber)?.doubleValue ?? 0)
      guard width.isFinite, width > 0 else {
        throw failure("Slide \(index + 1) has no printable area.")
      }
      let configuration = WKPDFConfiguration()
      configuration.rect = CGRect(x: 0, y: 0, width: width, height: width * 9 / 16)
      let data = try await webView.pdf(configuration: configuration)
      try autoreleasepool {
        guard let provider = CGDataProvider(data: data as CFData),
          let pdf = CGPDFDocument(provider), pdf.numberOfPages == 1,
          let page = pdf.page(at: 1), !page.getBoxRect(.mediaBox).isEmpty
        else {
          throw failure("WebKit could not render slide \(index + 1).")
        }
        output.beginPDFPage(nil)
        output.saveGState()
        output.concatenate(
          page.getDrawingTransform(.mediaBox, rect: pageRect, rotate: 0, preserveAspectRatio: false)
        )
        output.drawPDFPage(page)
        output.restoreGState()
        if let links = description?["links"] as? [[String: Any]] {
          for link in links {
            addLink(link, scale: pageRect.width / width, to: output)
          }
        }
        output.endPDFPage()
      }
    }
  }

  private func addLink(_ link: [String: Any], scale: CGFloat, to output: CGContext) {
    guard let href = link["href"] as? String, let url = URL(string: href),
      let scheme = url.scheme?.lowercased(), ["https", "http", "mailto"].contains(scheme)
    else { return }
    let values = ["x", "y", "w", "h"].compactMap { (link[$0] as? NSNumber)?.doubleValue }.map {
      CGFloat($0) * scale
    }
    guard values.count == 4, values.allSatisfy({ $0.isFinite }), values[2] > 0, values[3] > 0 else {
      return
    }
    let rect = CGRect(
      x: values[0], y: pageRect.height - values[1] - values[3], width: values[2], height: values[3]
    )
    .intersection(pageRect)
    if !rect.isEmpty { output.setURL(url as CFURL, for: rect) }
  }

  private func failure(_ message: String) -> Error {
    NSError(domain: "Colloquium.PDF", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
  }
}
