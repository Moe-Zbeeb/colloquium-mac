function installActions({el,frames,command,send,select,slides,position,add}) {
  const dialog=el('palette'),input=el('query'),list=el('choices'),results=el('results')
  const icons={
    help:'M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0 M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2 M12 17v.1',
    add:'M4 4h16v16H4z M12 8v8 M8 12h8',
    find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    copy:'M9 9h12v12H9z M15 5V3H3v12h2',
    move:'M8 4v16 M4 8l4-4 4 4 M16 20V4 M12 16l4 4 4-4',
    notes:'M4 3h16v13l-5 5H4z M14 21v-6h6 M8 8h8 M8 12h4',
    play:'M6 3l14 9-14 9z',
    save:'M4 4h13l3 3v13H4z M8 4v6h8V4 M8 20v-6h8v6',
    export:'M4 13v7h16v-7 M12 15V3 M7 8l5-5 5 5',
    file:'M5 3h9l5 5v13H5z M14 3v6h5 M9 13h6 M9 17h4',
    markdown:'M8 7l-5 5 5 5 M16 7l5 5-5 5 M14 4l-4 16',
    layout:'M3 4h18v16H3z M3 9h18 M10 9v11',
    trash:'M3 6h18 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
    undo:'M9 5l-6 6 6 6 M3 11h12a6 6 0 0 1 6 6v2',
    redo:'M15 5l6 6-6 6 M21 11H9a6 6 0 0 0-6 6v2'
  }
  const actions=[
    ['add','Add a slide','⇧⌘M','add','insert new layout'],
    ['find','Find a slide','⌘F','find','search text number jump go to'],
    ['dupe','Duplicate slide','⌘D','copy','copy'],
    ['notes','Speaker notes','⌥⌘N','notes','show hide toggle'],
    ['play','Play from this slide','⌘↵','play','present start current'],
    ['begin','Play from the beginning','⇧⌘↵','play','present first start'],
    ['html','Export offline presentation','⌘E','export','save html browser'],
    ['pdf','Export PDF','⌘P','export','print'],
    ['zip','Export Colloquium source','','export','zip markdown'],
    ['earlier','Move slide earlier','⌥⌘[','move','up reorder'],
    ['later','Move slide later','⌥⌘]','move','down reorder'],
    ['remove','Delete slide','','trash','remove'],
    ['undo','Undo','⌘Z','undo',''],
    ['redo','Redo','⇧⌘Z','redo',''],
    ['new','New presentation','⌘N','add','blank document'],
    ['open','Open presentation','⌘O','file','load file'],
    ['sample','Open example presentation','','file','sample commute'],
    ['save','Save','⌘S','save','file'],
    ['saveAs','Save as…','⇧⌘S','save','copy file'],
    ['reveal','Show presentation in Finder','','find','reveal file folder'],
    ['buildMarkdown','Build Markdown as HTML','⇧⌘B','markdown','md cli compile'],
    ['buildPowerPoint','Export Markdown to PowerPoint','','markdown','md pptx cli'],
    ['examples','Copy Markdown example projects','','copy','colloquium source samples'],
    ['copyCommand','Copy CLI command','','markdown','terminal path'],
    ['showCLI','Show CLI in Finder','','markdown','reveal folder terminal'],
    ['help','Getting started','','help','learn guide help welcome'],
    ['markdownHelp','Using Markdown','','help','learn guide help examples'],
    ['shortcuts','Keyboard shortcuts','⌘/','help','keys controls commands help']
  ]
  const direct=new Set(['add','find','dupe','notes','earlier','later','remove','undo','redo','help','shortcuts','markdownHelp'])
  const rowHeight=44
  const index=new WeakMap()
  const normalize=text=>text.toLocaleLowerCase().normalize('NFD').replace(/\p{M}/gu,'')
  let scope='all',items=[],active=-1,range=''
  function find(query) {
    const words=normalize(query).split(/\s+/).filter(Boolean)
    const matches=value=>words.every(word=>value.includes(word))
    const commands=[],related=[],pages=[],layouts=[]
    if(scope==='all') {
      for(const [action,label,keys,icon,hints] of actions) {
        if(direct.has(action) && el(action)?.disabled) continue
        if(!matches(normalize(label+' '+hints))) continue
        const bucket=matches(normalize(label))?commands:related
        bucket.push({action,label,keys,icon})
      }
    }
    if(scope==='slides' || (query && scope==='all')) {
      const number=query.match(/^(?:#|slide\s*)?(\d+)$/i)
      for(const [i,row] of slides().entries()){
        const name=frames[row.layout].name
        const label=i===0?row.fields.slice(0,3).join(' '):row.fields[0]
        if(words.length && !index.has(row)) index.set(row,normalize(name+' '+row.fields.join(' ')))
        const item={page:i,label,detail:name}
        if(number && Number(number[1])===i+1) pages.unshift(item)
        else if(!words.length || matches(index.get(row))) pages.push(item)
      }
    }
    if(scope==='layouts' || (query && scope==='all')) {
      frames.forEach((frame,i)=>{
        if(i===0 || i===14 || !matches(normalize('add layout '+frame.name))) return
        layouts.push({layout:i,icon:'layout',label:frame.name,detail:'Add layout'})
      })
    }
    return [...commands,...related,...pages,...layouts]
  }
  function row(item,i) {
    const option=document.createElement('div')
    option.id='choice-'+i
    option.dataset.choice=i
    option.setAttribute('role','option')
    option.setAttribute('aria-posinset',i+1)
    option.setAttribute('aria-setsize',items.length)
    option.style.top=(rowHeight*i)+'px'
    if(item.icon) option.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[item.icon]+'"/></svg>'
    else {
      const count=document.createElement('small')
      count.textContent=String(item.page+1).padStart(2,'0')
      option.append(count)
    }
    const label=document.createElement('span')
    label.textContent=item.label
    option.append(label)
    if(item.keys || item.detail) {
      const info=document.createElement(item.keys?'kbd':'em')
      info.textContent=item.keys || item.detail
      option.append(info)
    }
    return option
  }
  function render() {
    if(!dialog.open) return
    const first=Math.max(0,Math.floor(list.scrollTop/rowHeight)-2)
    const last=Math.min(items.length,Math.ceil((list.scrollTop+list.clientHeight)/rowHeight)+2)
    const key=first+'/'+last
    if(range!==key) {
      range=key
      results.replaceChildren(...items.slice(first,last).map((item,offset)=>row(item,first+offset)))
    }
    for(const option of results.children) option.setAttribute('aria-selected',String(Number(option.dataset.choice)===active))
    if(active>=first && active<last) input.setAttribute('aria-activedescendant','choice-'+active)
    else input.removeAttribute('aria-activedescendant')
  }
  function highlight(i) {
    active=items.length?Math.min(Math.max(0,i),items.length-1):-1
    if(active>=0) {
      const y=active*rowHeight
      if(y<list.scrollTop) list.scrollTop=y
      else if(y+rowHeight>list.scrollTop+list.clientHeight) list.scrollTop=y+rowHeight-list.clientHeight
    }
    render()
  }
  function search() {
    const query=input.value.trim()
    items=find(query)
    range=''
    list.hidden=!items.length
    el('no-results').hidden=!!items.length
    el('result-count').textContent=items.length+(items.length===1?' result':' results')
    results.style.height=(items.length*rowHeight)+'px'
    list.scrollTop=0
    highlight(!query && scope==='slides'?position():0)
  }
  function choose(i) {
    const item=items[i]
    if(!item) return
    if(item.action==='find') return open('slides')
    dialog.close()
    if(item.page!==undefined) return select(item.page)
    if(item.layout!==undefined) return add(item.layout)
    if(direct.has(item.action)) command(item.action)
    else send(item.action)
  }
  function open(mode,clear=true) {
    scope=mode
    if(clear) input.value=''
    input.placeholder={all:'Search actions, slides or layouts',slides:'Find a slide by number or text',layouts:'Search slide layouts'}[scope]
    for(const button of el('scopes').querySelectorAll('button')) button.setAttribute('aria-pressed',String(button.dataset.scope===scope))
    if(!dialog.open) dialog.showModal()
    input.focus()
    search()
  }
  list.addEventListener('scroll',render,{passive:true})
  list.onclick=e=>{
    const option=e.target.closest('[data-choice]')
    if(option) choose(Number(option.dataset.choice))
  }
  list.onmousedown=e=>{if(e.target.closest('[data-choice]')) e.preventDefault()}
  input.oninput=search
  input.onkeydown=e=>{
    if(e.isComposing) return
    const page=Math.max(1,Math.floor(list.clientHeight/rowHeight))
    if((e.metaKey || e.ctrlKey) && ['k','f'].includes(e.key.toLowerCase())){
      e.preventDefault()
      return open(e.key.toLowerCase()==='k'?'all':'slides')
    }
    if(e.metaKey || e.ctrlKey || e.altKey) return
    const delta={ArrowDown:1,ArrowUp:-1,PageDown:page,PageUp:-page}[e.key]
    if(delta) {
      e.preventDefault()
      highlight(active+delta)
    } else if(e.key==='Enter') {
      e.preventDefault()
      choose(active)
    } else if(e.key==='Escape') {
      e.preventDefault()
      dialog.close()
    }
  }
  for(const button of el('scopes').querySelectorAll('button')) button.onclick=()=>open(button.dataset.scope,false)
  dialog.onclose=()=>{
    if(dialog.open) return
    items=[]
    input.value=''
    results.replaceChildren()
  }
  return {open}
}
