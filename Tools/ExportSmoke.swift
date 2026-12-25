import Foundation

extension Studio {
  func checkInterruptedWrite(in folder: URL) async throws {
    let file = folder.appendingPathComponent("keep-\(UUID().uuidString).html")
    defer { try? fm.removeItem(at: file) }
    let original = Data("Keep this copy".utf8)
    try original.write(to: file)
    var started = false
    do {
      try await ExportFiles.write("html", to: file) {
        guard !started else { throw AppError("Test interruption") }
        started = true
        return ExportPart(name: nil, content: "Incomplete export", encoded: false)
      }
      throw AppError("Interrupted export unexpectedly completed.")
    } catch let error as AppError where error.message == "Test interruption" {}
    guard try Data(contentsOf: file) == original else {
      throw AppError("An interrupted export changed the original.")
    }
  }

  func checkLargeExports(in folder: URL) async throws {
    let image = try Data(contentsOf: URL(fileURLWithPath: "Artwork/AppIcon.png"))
      .base64EncodedString()
    _ = try await js(
      """
      const frames=JSON.parse(document.getElementById('library').textContent).frames
      const rows=[0,...Array(32).fill(9),14].map((layout,i)=>({
        layout,fields:frames[layout].fields.slice(),images:{},links:{},notes:'Speaker note '+i
      }))
      for(const [index,row] of rows.entries()){
        if(row.layout!==9) continue
        row.fields[0]='Figure '+index+' – Δ'
        row.images[1]={data:'data:image/png;base64,'+image,ext:'png',alt:'Test figure '+index}
      }
      studio.load({slides:rows,at:14})
      """, ["image": image])
    let deck = folder.appendingPathComponent("Large.colloquium")
    let html = folder.appendingPathComponent("Large.html")
    let zip = folder.appendingPathComponent("Large.zip")
    defer {
      for url in [deck, html, zip] { try? fm.removeItem(at: url) }
    }
    remember(deck)
    _ = try await save()
    try await export("html", to: html)
    try await export("zip", to: zip)
    guard try (deck.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0) > 30 * 1024 * 1024,
      try (html.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0) > 30 * 1024 * 1024,
      try (zip.resourceValues(forKeys: [.fileSizeKey]).fileSize ?? 0) > 20 * 1024 * 1024
    else { throw AppError("A large export was truncated.") }
    _ = try await js("studio.command('new')")
    try await load(deck)
    _ = try await js(
      """
      if(studio.metadata().position!==14 || studio.metadata().count!==34) throw Error('Missing slides')
      if(document.querySelector('#canvas h2').textContent!=='Figure 14 – Δ') throw Error('Missing title')
      if(document.getElementById('notes').value!=='Speaker note 14') throw Error('Missing notes')
      await document.querySelector('#canvas img').decode()
      """)
    print("Verified large save, HTML, ZIP and reload using 32 embedded figures")
  }
}
