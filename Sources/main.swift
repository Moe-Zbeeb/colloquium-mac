import AppKit
import UniformTypeIdentifiers
import WebKit

extension UTType {
  static let slidesFile = UTType(
    exportedAs: "io.github.moe-zbeeb.colloquium-mac.presentation", conformingTo: .json)
}

struct AppError: LocalizedError {
  let message: String
  init(_ message: String) { self.message = message }
  var errorDescription: String? { message }
}

@MainActor
final class Studio: NSObject, NSApplicationDelegate, NSWindowDelegate, WKScriptMessageHandler,
  WKNavigationDelegate, WKUIDelegate, NSMenuDelegate
{
  var window: NSWindow!
  var web: WKWebView!
  var document: URL?
  var pending: URL?
  var ready = false
  var dirty = false
  var busy = false
  var playing = false
  var enteredFullScreen = false
  var terminating = false
  var permittedClose = false
  var title = "Colloquium"
  var count = 0
  let resources = Bundle.main.resourceURL!
  let fm = FileManager.default
  let defaults = UserDefaults.standard

  func applicationDidFinishLaunching(_ notification: Notification) {
    #if TEST
      NSApp.setActivationPolicy(.accessory)
    #else
      NSApp.setActivationPolicy(.regular)
    #endif
    buildMenus()
    let available = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1320, height: 860)
    let area = NSRect(
      x: 0, y: 0, width: min(1440, available.width - 50), height: min(943, available.height - 60))
    window = NSWindow(
      contentRect: area, styleMask: [.titled, .closable, .resizable, .miniaturizable],
      backing: .buffered, defer: false)
    window.minSize = NSSize(width: 890, height: 580)
    window.delegate = self
    window.isReleasedWhenClosed = false
    window.isRestorable = false
    window.title = "Colloquium"
    window.center()
    #if TEST
      window.setContentSize(NSSize(width: 1280, height: 790))
    #else
      window.setFrameAutosaveName("ColloquiumWindow")
    #endif
    let config = WKWebViewConfiguration()
    config.websiteDataStore = .nonPersistent()
    config.userContentController.add(self, name: "app")
    let report =
      "window.addEventListener('error',e=>{if(e.message)window.webkit.messageHandlers.app.postMessage({action:'error',message:e.message+' at line '+e.lineno})})"
    config.userContentController.addUserScript(
      WKUserScript(source: report, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    web = WKWebView(frame: area, configuration: config)
    web.navigationDelegate = self
    web.uiDelegate = self
    web.allowsBackForwardNavigationGestures = false
    window.contentView = web
    window.makeFirstResponder(web)
    #if TEST
      window.orderBack(nil)
    #else
      window.makeKeyAndOrderFront(nil)
      NSApp.activate(ignoringOtherApps: true)
    #endif
    web.loadFileURL(
      resources.appendingPathComponent("studio.html"), allowingReadAccessTo: resources)
  }

  func buildMenus() {
    let bar = NSMenu()
    NSApp.mainMenu = bar
    func menu(_ label: String) -> NSMenu {
      let sub = NSMenu(title: label)
      bar.addItem(withTitle: label, action: nil, keyEquivalent: "").submenu = sub
      return sub
    }
    func insert(
      _ menu: NSMenu, _ title: String, _ command: String, _ key: String = "",
      _ flags: NSEvent.ModifierFlags = .command
    ) {
      let item = menu.addItem(
        withTitle: title, action: #selector(menuCommand(_:)), keyEquivalent: key)
      item.target = self
      item.representedObject = command
      item.keyEquivalentModifierMask = flags
    }
    let app = menu("Colloquium")
    app.addItem(
      withTitle: "About Colloquium",
      action: #selector(NSApplication.orderFrontStandardAboutPanel(_:)), keyEquivalent: "")
    app.addItem(.separator())
    app.addItem(
      withTitle: "Hide Colloquium", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
    app.addItem(
      withTitle: "Quit Colloquium", action: #selector(NSApplication.terminate(_:)),
      keyEquivalent: "q")
    let file = menu("File")
    insert(file, "New Presentation", "new", "n")
    insert(file, "Open…", "open", "o")
    let recent = NSMenu(title: "Open Recent")
    recent.delegate = self
    file.addItem(withTitle: "Open Recent", action: nil, keyEquivalent: "").submenu = recent
    insert(file, "Open Example Presentation", "sample")
    file.addItem(.separator())
    insert(file, "Save", "save", "s")
    insert(file, "Save As…", "saveAs", "s", [.command, .shift])
    insert(file, "Show in Finder", "reveal")
    file.addItem(.separator())
    insert(file, "Export Presentation HTML…", "html", "e")
    insert(file, "Export PDF…", "pdf", "p")
    insert(file, "Export Colloquium Source…", "zip")
    file.addItem(.separator())
    file.addItem(
      withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    let edit = menu("Edit")
    insert(edit, "Quick Actions…", "actions", "k")
    insert(edit, "Find a Slide…", "find", "f")
    edit.addItem(.separator())
    insert(edit, "Undo", "undo", "z")
    insert(edit, "Redo", "redo", "z", [.command, .shift])
    edit.addItem(.separator())
    for (name, key, action) in [
      ("Cut", "x", "cut:"), ("Copy", "c", "copy:"), ("Paste", "v", "paste:"),
      ("Select All", "a", "selectAll:"),
    ] {
      edit.addItem(withTitle: name, action: NSSelectorFromString(action), keyEquivalent: key)
    }
    let slides = menu("Slide")
    insert(slides, "Add Slide…", "add", "m", [.command, .shift])
    insert(slides, "Duplicate Slide", "dupe", "d")
    insert(slides, "Delete Slide", "remove")
    insert(slides, "Move Earlier", "earlier", "[", [.command, .option])
    insert(slides, "Move Later", "later", "]", [.command, .option])
    slides.addItem(.separator())
    insert(slides, "Show or Hide Notes", "notes", "n", [.command, .option])
    let show = menu("Play")
    insert(show, "From Current Slide", "play", "\r")
    insert(show, "From Beginning", "begin", "\r", [.command, .shift])
    insert(show, "End Show", "stop", ".")
    let markdown = menu("Markdown")
    insert(markdown, "Build Markdown as HTML…", "buildMarkdown", "b", [.command, .shift])
    insert(markdown, "Export Markdown to PowerPoint…", "buildPowerPoint")
    markdown.addItem(.separator())
    insert(markdown, "Copy Example Projects…", "examples")
    insert(markdown, "Copy CLI Command", "copyCommand")
    insert(markdown, "Show CLI in Finder", "showCLI")
    let win = menu("Window")
    win.addItem(
      withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    win.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
    NSApp.windowsMenu = win
    let help = menu("Help")
    insert(help, "Getting Started", "help")
    insert(help, "Using Markdown", "markdownHelp")
    insert(help, "Keyboard Shortcuts", "shortcuts", "/")
    NSApp.helpMenu = help
  }

  func menuNeedsUpdate(_ menu: NSMenu) {
    menu.removeAllItems()
    let files = NSDocumentController.shared.recentDocumentURLs
    for file in files {
      let name =
        files.filter { $0.lastPathComponent == file.lastPathComponent }.count > 1
        ? file.lastPathComponent + " — " + file.deletingLastPathComponent().lastPathComponent
        : file.lastPathComponent
      let item = menu.addItem(withTitle: name, action: #selector(openRecent(_:)), keyEquivalent: "")
      item.target = self
      item.representedObject = file
      item.toolTip = file.path
    }
    if files.isEmpty {
      menu.addItem(withTitle: "No Recent Presentations", action: nil, keyEquivalent: "")
    } else {
      menu.addItem(.separator())
      menu.addItem(withTitle: "Clear Menu", action: #selector(clearRecent(_:)), keyEquivalent: "")
        .target = self
    }
  }

  @objc func openRecent(_ sender: NSMenuItem) {
    guard let file = sender.representedObject as? URL else { return }
    if file.standardizedFileURL == document?.standardizedFileURL {
      window.makeKeyAndOrderFront(nil)
    } else {
      run("open", file: file)
    }
  }

  @objc func clearRecent(_ sender: NSMenuItem) {
    NSDocumentController.shared.clearRecentDocuments(sender)
    defaults.removeObject(forKey: "lastPresentation")
  }

  @objc func menuCommand(_ sender: NSMenuItem) {
    guard let command = sender.representedObject as? String else { return }
    if ["undo", "redo"].contains(command) {
      web.evaluateJavaScript("document.activeElement.matches('textarea,input')") {
        [weak self] value, _ in
        if (value as? Bool) == true {
          self?.web.evaluateJavaScript("document.execCommand('\(command)')")
        } else {
          self?.run(command)
        }
      }
    } else {
      run(command)
    }
  }

  func userContentController(
    _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
  ) {
    guard message.frameInfo.isMainFrame, let msg = message.body as? [String: Any],
      let action = msg["action"] as? String
    else { return }
    switch action {
    case "ready":
      ready = true
      #if TEST
        Task { await smoke() }
      #else
        Task { await startup() }
      #endif
    case "state":
      dirty = msg["dirty"] as? Bool ?? dirty
      title = msg["title"] as? String ?? title
      count = msg["count"] as? Int ?? count
      syncTitle()
    case "link":
      if let raw = msg["href"] as? String, let url = URL(string: raw),
        ["https", "http", "mailto"].contains(url.scheme?.lowercased() ?? "")
      {
        NSWorkspace.shared.open(url)
      }
    case "error": NSLog("Editor: %@", msg["message"] as? String ?? "Could not render slide")
    default: run(action)
    }
  }

  func syncTitle() {
    window.isDocumentEdited = dirty
    window.representedURL = document
    window.title = (document?.deletingPathExtension().lastPathComponent ?? title) + " — Colloquium"
  }

  func js(_ body: String, _ arguments: [String: Any] = [:]) async throws -> Any? {
    try await web.callAsyncJavaScript(body, arguments: arguments, in: nil, contentWorld: .page)
  }

  func alert(_ error: Error) {
    let err = error as NSError
    let text =
      (err.userInfo["WKJavaScriptExceptionMessage"] as? String) ?? error.localizedDescription
    NSLog("Colloquium: %@", text)
    #if !TEST
      let notice = NSAlert()
      notice.messageText = "Colloquium couldn’t finish that action."
      notice.informativeText = text
      notice.runModal()
    #endif
  }

  func remember(_ file: URL?) {
    document = file
    if let file = file {
      #if !TEST
        defaults.set(file.path, forKey: "lastPresentation")
        NSDocumentController.shared.noteNewRecentDocumentURL(file)
      #endif
    }
    syncTitle()
  }

  func startup() async {
    busy = true
    defer { busy = false }
    let last = defaults.string(forKey: "lastPresentation").map { URL(fileURLWithPath: $0) }
    if let file = pending ?? last, fm.fileExists(atPath: file.path) {
      pending = nil
      do {
        try await load(file)
        return
      } catch { alert(error) }
    }
    do { _ = try await js("return studio.command('sample')") } catch { alert(error) }
  }

  func load(_ file: URL) async throws {
    let ext = file.pathExtension.lowercased()
    let importing = ["htm", "html"].contains(ext)
    guard importing || ext == "colloquium" else {
      throw AppError("Select a .colloquium deck or an editable HTML copy.")
    }
    var state = try String(contentsOf: file, encoding: .utf8)
    if importing {
      guard let start = state.range(of: "<script type=\"application/json\" id=\"saved\">"),
        let end = state.range(of: "</script>", range: start.upperBound..<state.endIndex)
      else {
        throw AppError(
          "Choose an editable Colloquium HTML copy. Exported presentations contain no editable document."
        )
      }
      state = String(state[start.upperBound..<end.lowerBound])
    }
    _ = try await js(
      "return studio.load(state,existing)", ["state": state, "existing": !importing])
    remember(importing ? nil : file)
  }

  var readableTypes: [UTType] {
    let registered = UTType.types(
      tag: "colloquium", tagClass: .filenameExtension, conformingTo: .data)
    return [.slidesFile, .html] + registered.filter { $0 != .slidesFile }
  }

  func openFile() -> URL? {
    let panel = NSOpenPanel()
    panel.allowedContentTypes = readableTypes
    panel.canChooseDirectories = false
    panel.message = "Open a Colloquium deck or an editable Colloquium HTML file."
    panel.allowsMultipleSelection = false
    return panel.runModal() == .OK ? panel.url : nil
  }

  func destination(_ kind: String) -> URL? {
    let panel = NSSavePanel()
    let type: UTType = ["html": .html, "zip": .zip, "pdf": .pdf][kind] ?? .slidesFile
    panel.allowedContentTypes = [type]
    panel.canCreateDirectories = true
    panel.isExtensionHidden = false
    let name = (document?.deletingPathExtension().lastPathComponent ?? title).replacingOccurrences(
      of: "/", with: "-"
    ).replacingOccurrences(of: ":", with: "-")
    panel.nameFieldStringValue = name + "." + (type.preferredFilenameExtension ?? "colloquium")
    panel.directoryURL = document?.deletingLastPathComponent()
    return panel.runModal() == .OK ? panel.url : nil
  }

  func save(_ saveAs: Bool = false) async throws -> Bool {
    guard let file = (saveAs ? nil : document) ?? destination("save") else { return false }
    guard let state = try await js("return studio.snapshot()") as? String else {
      throw AppError("No document is available.")
    }
    try Data(state.utf8).write(to: file, options: .atomic)
    remember(file)
    _ = try await js("studio.saved()")
    return true
  }

  func allowChange() async throws -> Bool {
    guard dirty else { return true }
    let question = NSAlert()
    question.messageText = "Save changes to “\(title)”?"
    question.informativeText = "Your applied edits will be lost if you don’t save them."
    question.addButton(withTitle: "Save")
    question.addButton(withTitle: "Cancel")
    question.addButton(withTitle: "Don’t Save")
    question.buttons[1].keyEquivalent = "\u{1b}"
    switch question.runModal() {
    case .alertFirstButtonReturn: return try await save()
    case .alertThirdButtonReturn: return true
    default: return false
    }
  }

  func export(_ kind: String, to file: URL) async throws {
    defer {
      window.ignoresMouseEvents = false
      syncTitle()
    }
    window.ignoresMouseEvents = true
    window.title = "Exporting \(kind.uppercased())…"
    if kind == "pdf" {
      let writer = SlidePDFWriter(webView: web)
      do {
        try await withCheckedThrowingContinuation {
          (continuation: CheckedContinuation<Void, Error>) in
          writer.export(to: file, count: count) { continuation.resume(with: $0) }
        }
      } catch {
        _ = try? await js("studio.command('stop')")
        throw error
      }
      _ = try await js("studio.command('stop')")
    } else {
      let script = kind == "zip" ? "return studio.source()" : "return studio.portable()"
      guard let value = try await js(script) as? String else {
        throw AppError("Cannot prepare the file.")
      }
      try await Task.detached(priority: .userInitiated) {
        if kind == "zip" {
          try ExportFiles.zip(value, to: file)
        } else {
          try ExportFiles.html(value, to: file)
        }
      }.value
    }
    _ = try await js("studio.notify(label)", ["label": "Exported \(file.lastPathComponent)"])
  }

  func run(_ action: String, file: URL? = nil) {
    guard ready && !busy else { return }
    if playing {
      if action == "stop" { endShow() }
      return
    }
    busy = true
    Task { @MainActor in
      defer { busy = false }
      do {
        guard try await js("return studio.canAct(action)", ["action": action]) as? Bool == true
        else {
          NSSound.beep()
          return
        }
        switch action {
        case "buildMarkdown": try await buildMarkdown(as: .html)
        case "buildPowerPoint": try await buildMarkdown(as: .pptx)
        case "examples": try await copyExamples()
        case "copyCommand": try await copyCommand()
        case "showCLI": NSWorkspace.shared.activateFileViewerSelecting([markdownTools.executable])
        case "open":
          guard let url = file ?? openFile(), try await allowChange() else { return }
          try await load(url)
        case "new", "sample":
          guard try await allowChange() else { return }
          _ = try await js("return studio.command(action)", ["action": action])
          remember(nil)
        case "save", "saveAs": _ = try await save(action == "saveAs")
        case "reveal":
          if let url = document {
            NSWorkspace.shared.activateFileViewerSelecting([url])
          } else {
            _ = try await js("studio.notify('Save this deck first.')")
          }
        case "pdf", "html", "zip":
          if let url = destination(action) { try await export(action, to: url) }
        case "play", "begin":
          _ = try await js("return studio.command(action)", ["action": action])
          playing = true
          window.makeFirstResponder(web)
          enteredFullScreen = !window.styleMask.contains(.fullScreen)
          if enteredFullScreen { window.toggleFullScreen(nil) }
        default: _ = try await js("return studio.command(action)", ["action": action])
        }
      } catch { alert(error) }
    }
  }

  func endShow(leaving: Bool = false) {
    guard playing else { return }
    playing = false
    web.evaluateJavaScript("studio.command('stop')")
    if !leaving && enteredFullScreen && window.styleMask.contains(.fullScreen) {
      window.toggleFullScreen(nil)
    }
    enteredFullScreen = false
  }

  func windowWillExitFullScreen(_ notification: Notification) { endShow(leaving: true) }
  func windowDidEnterFullScreen(_ notification: Notification) { window.makeFirstResponder(web) }
  func windowShouldClose(_ sender: NSWindow) -> Bool {
    if playing {
      endShow()
      return false
    }
    if permittedClose { return true }
    NSApp.terminate(nil)
    return false
  }
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    if permittedClose { return .terminateNow }
    if busy || terminating {
      NSSound.beep()
      return .terminateCancel
    }
    if playing { endShow() }
    if !dirty {
      permittedClose = true
      return .terminateNow
    }
    terminating = true
    Task { @MainActor in
      do { permittedClose = try await allowChange() } catch { alert(error) }
      terminating = false
      sender.reply(toApplicationShouldTerminate: permittedClose)
    }
    return .terminateLater
  }

  func application(_ application: NSApplication, open urls: [URL]) {
    guard let file = urls.first else { return }
    if !ready {
      pending = file
      return
    }
    if document?.standardizedFileURL == file.standardizedFileURL {
      window.makeKeyAndOrderFront(nil)
      return
    }
    run("open", file: file)
  }
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool
  {
    window?.makeKeyAndOrderFront(nil)
    return true
  }
  func webView(
    _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
    decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
  ) {
    let url = navigationAction.request.url
    let allowed =
      url?.standardizedFileURL
      == resources.appendingPathComponent("studio.html").standardizedFileURL
    decisionHandler(allowed ? .allow : .cancel)
  }
  func webView(
    _ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
    initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void
  ) {
    let panel = NSOpenPanel()
    panel.allowedContentTypes = [
      .png, .jpeg, .webP, .svg, UTType(filenameExtension: "avif") ?? .image,
    ]
    panel.beginSheetModal(for: window) { result in
      completionHandler(result == .OK ? panel.urls : nil)
    }
  }
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    ready = false
    dirty = false
    busy = false
    playing = false
    alert(AppError("The editor stopped. Colloquium will reopen the last saved version."))
    webView.reload()
  }
  func webView(
    _ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
    withError error: Error
  ) { alert(error) }
}
MainActor.assumeIsolated {
  let application = NSApplication.shared
  let delegate = Studio()
  application.delegate = delegate
  withExtendedLifetime(delegate) { application.run() }
}
