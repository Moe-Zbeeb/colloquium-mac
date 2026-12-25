import Foundation

extension Studio {
  func checkNavigation() async throws {
    let metrics = try await js(
      """
      const {slides}=JSON.parse(studio.snapshot())
      const rows=[slides[0],...Array.from({length:998},(_,index)=>({
        ...slides[1],fields:['Trial '+(index+2),...slides[1].fields.slice(1)]
      })),slides.at(-1)]
      const now=performance.now()
      studio.load({slides:rows,at:450})
      const strip=document.getElementById('strip')
      const visible=()=>{
        const current=strip.querySelector('[aria-current]')
        if(!current || Number(current.dataset.index)!==studio.metadata().position) throw Error('Wrong navigator selection')
        const box=strip.getBoundingClientRect(), selected=current.getBoundingClientRect()
        if(selected.top<box.top-1 || selected.bottom>box.bottom+1) throw Error('Selection outside navigator')
        const indices=Array.from(strip.querySelectorAll('button'),b=>Number(b.dataset.index))
        if(indices.length>12 || indices.some((n,i)=>i && n!==indices[i-1]+1)) throw Error('Unbounded or unordered thumbnails')
        return indices.length
      }
      let maximum=visible()
      for(const index of [999,998,400,0,1,45,33,29,523,900]) {
        studio.select(index)
        maximum=Math.max(maximum,visible())
      }
      const reference=strip.querySelector('[data-index="899"]')
      document.querySelector('#canvas h2 [data-slot]').click()
      document.getElementById('value').value='A revised title'
      document.getElementById('fieldform').requestSubmit()
      if(!reference || strip.querySelector('[data-index="899"]')!==reference) throw Error('Unchanged thumbnail was replaced')
      studio.command('undo')
      if(studio.metadata().dirty) throw Error('Undo did not return to the saved state')
      for(let i=0;i<40;i++) studio.command('dupe')
      for(let i=0;i<40;i++) studio.command('undo')
      if(studio.metadata().count!==1008) throw Error('Undo limit was lost')
      for(let i=0;i<32;i++) studio.command('redo')
      if(studio.metadata().count!==1040) throw Error('Redo history was lost')
      studio.command('play')
      if(strip.querySelector('button')) throw Error('Editing thumbnails retained during presentation')
      studio.advance(1)
      studio.command('stop')
      visible()
      const elapsed=Math.round(performance.now()-now)
      studio.command('sample')
      return maximum+' mounted thumbnails or fewer in a 1,000-slide test ('+elapsed+' ms)'
      """)
    print("Verified \(metrics as? String ?? "large-deck navigation")")
  }
}
