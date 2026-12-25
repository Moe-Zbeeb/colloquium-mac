import Foundation

extension Studio {
  func checkTimeline(in folder: URL) async throws {
    let badge = try Data(contentsOf: resources.appendingPathComponent("Badge.png"))
      .base64EncodedString()
    _ = try await js(
      """
      const frames=JSON.parse(document.getElementById('library').textContent).frames
      const slides=[0,68,14].map(layout=>({layout,fields:frames[layout].fields,images:{},links:{}}))
      const logo='data:image/png;base64,'+badge
      slides[1].timelineLogos=Array(6).fill(logo)
      studio.load({slides,at:1})
      studio.load(studio.snapshot())
      if(document.querySelectorAll('#canvas [data-marker]').length!==6) throw Error('Missing timeline controls')
      document.querySelector('#canvas [data-marker="2"]').click()
      document.getElementById('clearimg').click()
      if(document.querySelectorAll('#canvas .timeline-logo').length!==5) throw Error('Removing a logo failed')
      studio.command('undo')
      const images=Array.from(document.querySelectorAll('#canvas .timeline-logo'))
      if(images.length!==6) throw Error('Undo did not recover the logo')
      await Promise.all(images.map(image=>image.decode()))
      const source=JSON.parse(studio.source())
      for(let i=1;i<=6;i++){
        const name='logo-02-'+i+'.png'
        if(source.images[name]!==logo || !source.markdown.includes('assets/'+name)) throw Error('Logo missing in Markdown')
      }
      if(studio.portable().includes('data-marker=')) throw Error('Editor controls leaked into the export')
      studio.command('play')
      if(document.querySelectorAll('#player .visible .timeline-logo').length!==0) throw Error('Early timeline reveal')
      studio.advance(1)
      if(document.querySelectorAll('#player .visible .timeline-logo').length!==1) throw Error('Wrong timeline step')
      studio.command('stop')
      """, ["badge": badge])
    guard count == 3 else { throw AppError("Timeline test needs three slides") }
    for kind in ["html", "zip", "pdf"] {
      try await export(kind, to: folder.appendingPathComponent("Timeline." + kind))
    }
    _ = try await js("studio.command('sample')")
    print("Verified six timeline logos, editing, reveals and exports")
  }
}
