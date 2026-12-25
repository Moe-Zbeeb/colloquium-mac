import AppKit

extension Studio {
  func testShortcut(_ command: String, key: String, code: UInt16) async throws {
    guard
      let item = NSApp.mainMenu?.items.compactMap(\.submenu).flatMap(\.items).first(where: {
        $0.representedObject as? String == command
      }), item.keyEquivalent == key, item.keyEquivalentModifierMask == .command,
      let event = NSEvent.keyEvent(
        with: .keyDown, location: .zero, modifierFlags: .command, timestamp: 0,
        windowNumber: window.windowNumber, context: nil, characters: key,
        charactersIgnoringModifiers: key, isARepeat: false, keyCode: code),
      NSApp.mainMenu?.performKeyEquivalent(with: event) == true
    else {
      throw AppError("Missing keyboard shortcut for \(command)")
    }
    for _ in 0..<100 {
      if !busy { return }
      try await Task.sleep(nanoseconds: 10_000_000)
    }
    throw AppError("Shortcut did not finish")
  }

  func checkActions() async throws {
    try await testShortcut("actions", key: "k", code: 40)
    _ = try await js(
      """
      const input=document.getElementById('query')
      const enter=()=>input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))
      const type=q=>{input.value=q;input.dispatchEvent(new Event('input'))}
      const first=()=>document.querySelector('#results [aria-selected=true] span')?.textContent
      if(!document.getElementById('palette').open || first()!=='Add a slide') throw Error('Quick Actions did not open')
      type('markdown')
      if(first()!=='Build Markdown as HTML') throw Error('Weak search match ranked first')
      type('Duplicate')
      enter()
      if(studio.metadata().count!==9) throw Error('Duplicate action failed')
      studio.command('undo')
      studio.command('actions')
      type('zzzzempty')
      enter()
      if(document.getElementById('no-results').hidden) throw Error('Missing empty state')
      type('Equation')
      document.querySelector('[data-scope=layouts]').click()
      enter()
      if(studio.metadata().count!==9 || !document.querySelector('#canvas .katex')) throw Error('Layout action failed')
      studio.command('undo')
      """)
    try await testShortcut("find", key: "f", code: 3)
    _ = try await js(
      """
      const input=document.getElementById('query')
      const type=q=>{input.value=q;input.dispatchEvent(new Event('input'))}
      if(!document.getElementById('palette').open) throw Error('Slide finder did not open')
      type('Use the same route throughout')
      if(!document.querySelector('#no-results:not([hidden])')) throw Error('Speaker notes appeared in search')
      type('6')
      input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))
      if(studio.metadata().position!==5) throw Error('Slide number did not navigate')
      studio.select(0)
      studio.command('actions')
      type('Duplicate')
      if(document.getElementById('no-results').hidden) throw Error('Cover can be duplicated')
      document.getElementById('palette').close()
      studio.select(2)
      """)
    try await testShortcut("shortcuts", key: "/", code: 44)
    _ = try await js(
      """
      const help=document.getElementById('handbook')
      if(!help.open || help.querySelector('[data-guide="shortcuts"]').hidden) throw Error('Shortcut reference did not open')
      for(const name of ['help','markdownHelp','shortcuts']){
        help.querySelector('[data-topic="'+name+'"]').click()
        if(help.querySelector('[data-guide="'+name+'"]').hidden) throw Error('Missing help topic')
      }
      help.close()
      """)
    print("Verified native ⌘K, ⌘F and ⌘/, action ranking, slide search, layout insertion and help")
  }
}
