import AppKit
import Foundation
import UniformTypeIdentifiers
import WebKit

extension Studio {
  func smoke() async {
    guard let path = ProcessInfo.processInfo.environment["TEST_OUTPUT"] else { exit(2) }
    let folder = URL(fileURLWithPath: path)
    func check(_ condition: String) async throws {
      guard try await js("return !!(" + condition + ")") as? Bool == true else {
        throw AppError("Check failed: " + condition)
      }
    }
    func execute(_ instructions: String) async throws {
      _ = try await js(instructions)
    }
    func screenshot(_ filename: String) async throws {
      let image = try await web.takeSnapshot(configuration: nil)
      guard let tiff = image.tiffRepresentation,
        let png = NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])
      else {
        throw AppError("Cannot capture editor preview")
      }
      try png.write(to: folder.appendingPathComponent(filename))
    }
    do {
      if ProcessInfo.processInfo.environment["COLLOQUIUM_STRESS"] == "1" {
        try await checkLargeExports(in: folder)
        exit(0)
      }
      let recognized = UTType.types(
        tag: "colloquium", tagClass: .filenameExtension, conformingTo: .data)
      guard readableTypes.contains(.slidesFile), recognized.allSatisfy(readableTypes.contains)
      else {
        throw AppError("The Open panel is missing a registered deck type.")
      }
      try await execute("studio.command('sample')")
      try await check("studio.metadata().count===8 && !studio.metadata().dirty")
      try await execute("studio.select(2); await document.fonts.ready")
      try await Task.sleep(nanoseconds: 600_000_000)
      try await check("document.querySelectorAll('#canvas .katex').length===4")
      try await check("document.querySelectorAll('#strip .mini .slide').length<8")
      try await check("document.querySelectorAll('#strip .mini .slide').length>0")
      try await screenshot("editor.png")
      try await checkActions()
      try await execute("studio.command('actions')")
      try await Task.sleep(nanoseconds: 350_000_000)
      try await screenshot("actions.png")
      try await execute("document.getElementById('palette').close()")
      try await execute("studio.select(3); studio.command('play')")
      try await check("document.querySelector('#player .fragment:not(.visible)')")
      try await execute(
        """
        document.getElementById('screen').dispatchEvent(new PointerEvent('pointermove',{clientY:innerHeight-20}))
        """)
      try await check("!document.getElementById('transport').hidden")
      try await execute("document.getElementById('step-next').click()")
      try await check("document.querySelector('#player .fragment.visible')")
      try await execute("document.getElementById('blank').click()")
      try await check(
        "!document.getElementById('resume').hidden && document.getElementById('transport').hidden")
      try await execute(
        "document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'b', bubbles:true}))")
      try await check(
        "document.getElementById('resume').hidden && document.querySelector('#player .fragment.visible')"
      )
      try await check("document.getElementById('play-count').textContent==='4 / 8'")
      try await execute("studio.advance(-1); studio.command('stop'); studio.command('dupe')")
      try await check("studio.metadata().count===9")
      try await execute("studio.command('undo'); studio.command('redo'); studio.command('remove')")
      try await check("studio.metadata().count===8")
      try await execute("studio.select(4)")
      try await check("document.querySelector('#canvas .hljs-keyword')")
      try await execute(
        """
        document.querySelector('#canvas h2 [data-slot]').click()
        document.getElementById('value').value='Modified title'
        document.getElementById('fieldform').requestSubmit()
        studio.command('notes')
        const input=document.getElementById('notes')
        input.value='Private speaker note for testing'
        input.dispatchEvent(new Event('input'))
        studio.command('notes')
        """)
      try await check("studio.metadata().dirty")
      let file = folder.appendingPathComponent("roundtrip.colloquium")
      remember(file)
      _ = try await save()
      let saved = try String(contentsOf: file, encoding: .utf8)
      guard try await js("return studio.snapshot()") as? String == saved else {
        throw AppError("Streaming changed the saved document.")
      }
      try await check("!studio.metadata().dirty")
      try await execute("studio.command('new')")
      try await check("studio.metadata().count===3 && !studio.metadata().dirty")
      try await load(file)
      try await check("document.querySelector('#canvas h2').textContent==='Modified title'")
      try await check("document.getElementById('notes').value==='Private speaker note for testing'")
      try await check("!studio.portable().includes('Private speaker note for testing')")
      try await check("!studio.source().includes('Private speaker note for testing')")
      try await execute("studio.command('add')")
      try await check("document.querySelectorAll('#catalog button').length===67")
      try await execute(
        "document.querySelector('#catalog button[data-layout=\"68\"]').click(); studio.command('play')"
      )
      try await check("document.querySelectorAll('#player .station').length===6")
      try await check("document.querySelectorAll('#player .fragment.visible').length===0")
      try await execute("studio.advance(1);studio.advance(1)")
      try await check("document.querySelectorAll('#player .fragment.visible').length===2")
      try await execute("studio.command('stop'); studio.command('sample')")
      let badge = try Data(contentsOf: resources.appendingPathComponent("Badge.png"))
        .base64EncodedString()
      _ = try await js(
        """
        const state=JSON.parse(studio.snapshot())
        const fields=JSON.parse(document.getElementById('library').textContent).frames[9].fields
        const data='data:image/png;base64,'+badge
        state.slides.splice(1,0,{layout:9,fields,links:{3:'https://example.org/'},images:{1:{data,alt:'Example icon',ext:'png'}}})
        state.at=1
        studio.load(state)
        await document.querySelector('#canvas img').decode()
        """, ["badge": badge])
      try await check("document.querySelector('#canvas img').naturalWidth>0")
      try await check("studio.portable().includes('alt=\"Example icon\"')")
      try await check(
        "JSON.parse(studio.source()).images['figure-02.png'].startsWith('data:image/png;base64,')")
      try await check("document.querySelector('#canvas .source a').href==='https://example.org/'")
      try await execute(
        """
        const {frames}=JSON.parse(document.getElementById('library').textContent)
        const layouts=frames.map(({fields},layout)=>({fields,layout,images:{},links:{}}))
        const last=layouts.splice(14,1)[0]
        studio.load({slides:[...layouts,last]})
        for (let i=0;i<frames.length;i++) {
            studio.select(i)
            if (!document.querySelector('#canvas .slide.active')) throw Error('Missing slide '+i)
            const frame=frames[JSON.parse(studio.snapshot()).slides[i].layout]
            const n=new Set(Array.from(document.querySelectorAll('#canvas [data-slot]'),node=>node.dataset.slot)).size
            if(n!==frame.fields.length) throw Error(frame.name+' has '+n+' editable fields instead of '+frame.fields.length)
        }
        studio.command('sample')
        """)
      try await Task.sleep(nanoseconds: 300_000_000)
      guard count == 8 else { throw AppError("Expected eight slides") }
      for kind in ["html", "zip", "pdf"] {
        try await export(kind, to: folder.appendingPathComponent("Commute." + kind))
      }
      let expectedHTML = try await js("return studio.portable()") as? String
      let actualHTML = try String(
        contentsOf: folder.appendingPathComponent("Commute.html"), encoding: .utf8)
      guard expectedHTML == actualHTML else { throw AppError("Streaming changed HTML contents.") }
      try await checkInterruptedWrite(in: folder)
      try await checkOpening(in: folder)
      try await checkNavigation()
      try await checkTimeline(in: folder)
      try await checkMarkdown()
      print("Verified all 69 layouts, editing, notes, undo, playback, saving, HTML, ZIP and PDF")
      exit(0)
    } catch {
      alert(error)
      exit(1)
    }
  }
}
