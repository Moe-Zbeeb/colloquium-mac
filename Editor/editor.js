(() => {
'use strict'
const el = id => document.getElementById(id)
const all = (scope,selector) => Array.from(scope.querySelectorAll(selector))
const send=(action,extra={})=>window.webkit.messageHandlers.app.postMessage({action,...extra})
const kit = JSON.parse(el('library').textContent)
const saved = JSON.parse(el('saved').textContent)
const frames = kit.frames
const fresh = layout => ({layout,fields:frames[layout].fields.slice(),links:{},images:{}})
let slides = saved.slides
let at = 0
let dragIndex = null
let answer = false
let lastSave = new WeakSet([slides])
let pictures = new Set()
let onDisk = false
let noticeTimer
let selected = 0
let imgDraft = null
let imageKey = 0
let logoIndex = null
let fileVersion = 0
const undo = []
const redo = []
const html = v => String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const title = () => slides[0].fields.slice(0,3).join(' ')
const current = () => slides[at]
const pinned = () => at===0 || at===slides.length-1
const num = i => String(i+1).padStart(2,'0')
const math = (t,k) => (t===6 && [1,2,5,8].includes(k)) || (t===35 && k===14)
const code = (t,k) => t===8 && k===2
const slots = {4:[2],9:[1],10:[2,5]}
frames.forEach((f,i)=>{if(f.imageSlots?.length) slots[i]=f.imageSlots})
const fig = t => Object.hasOwn(slots,t)
const contact = (t,k) => (t===0 && k>=5) || (t===14 && k>=1)
const canLink = (t,k) => frames[t].linkSlots?.includes(k) || (t===4 && k===1) || (t===13 && [1,4,7].includes(k)) || (t===9 && k===3) || (t===10 && k===7) || (t===11 && k===19)
const year = (t,k) => (t===0 && k===2) || (t===2 && k===1)
const email = (t,k) => (t===0 && k===6) || (t===14 && k===2)
const safeURL = value => {
  try {
    const u = new URL(value)
    return ['http:','https:'].includes(u.protocol) ? u.href : ''
  } catch { return '' }
}
const uri64 = value => {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for(let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.slice(i,i+8192))
  return btoa(binary)
}
function note(text) {
  clearTimeout(noticeTimer)
  el('notice').textContent = text
  el('notice').hidden = false
  noticeTimer = setTimeout(()=>{el('notice').hidden=true},3000)
}
function pictureSet(rows) {
  const media=new Set()
  for(const row of rows) {
    for(const image of Object.values(row.images)) media.add(image.data)
    for(const logo of row.timelineLogos || []) if(logo) media.add(logo)
  }
  return media
}
function remember(stack,next) {
  let bytes=0
  if(pictures!==next) {
    for(const data of pictures) if(!next.has(data)) bytes+=data.length
  }
  stack.push({slides,at,answer,pictures,bytes})
  const other=stack===undo?redo:undo
  let retained=undo.concat(redo).reduce((size,entry)=>size+entry.bytes,0)
  while((retained>24*1024*1024 || undo.length+redo.length>32) && other.length+stack.length>1) {
    retained-=(other.length?other:stack).shift().bytes
  }
  pictures=next
}
function change(rows,position=at,response=answer,next=pictures) {
  redo.length=0
  remember(undo,next)
  slides=rows
  at=position
  answer=response
  stage()
}
function restore(from,to) {
  if(!from.length) return
  const state=from.pop()
  remember(to,state.pictures)
  slides=state.slides
  at=state.at
  answer=state.answer
  stage()
}
function select(n) {
  if(!Number.isInteger(n) || n<0 || n>=slides.length) return
  at=n
  answer=false
  stage()
}
function addSlide(s) {
  const rows=slides.slice()
  const i=Math.min(at+1,rows.length-1)
  rows.splice(i,0,s)
  change(rows,i,false)
}
function moveTo(n) {
  if(pinned() || n===at || n<=0 || n>=slides.length-1) return
  const rows=slides.slice()
  const item=rows.splice(at,1)[0]
  rows.splice(n,0,item)
  change(rows,n)
}
function remove() {
  if(pinned()) return
  const rows=slides.filter((s,i)=>i!==at)
  change(rows,Math.min(at,rows.length-2),false,fig(current().layout)?pictureSet(rows):pictures)
}
const emphasis = (t,k) => frames[t].bold?.includes(k)
function fieldValue(s,k,mode) {
  const v=s.fields[k], t=s.layout
  if(emphasis(t,k)) {
    const clean=mode==='md' ? v.replace(/[&<>\x60_~$|\\[\]#!]/g,c=>'&#'+c.charCodeAt(0)+';') : html(v)
    return mode==='md' ? clean : clean.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
  }
  if(mode!=='md') return html(v)
  if(email(t,k)) return html(v)
  if(code(t,k) || math(t,k) || v===frames[t].fields[k]) return v
  return v.replace(/[&<>\x60*_~$|\\[\]#!]/g,c=>'&#'+c.charCodeAt(0)+';')
}
function imagePath(s,n,key) {
  const label=slots[s.layout]?.length===2 ? (Number(key)===slots[s.layout][0]?'-left':'-right') : ''
  return 'assets/figure-'+num(n)+label+'.'+s.images[key].ext
}
function logoPath(data,n,i) {
  const mime=data.slice(5,data.indexOf(';'))
  return 'assets/logo-'+num(n)+'-'+(i+1)+'.'+accepted[mime]
}
function fill(s,n,mode) {
  const t=s.layout, template=frames[t]
  let block=mode==='md' ? template.md : template.html
  block=block.replace(/ZZFIT(\d+)ZZ/g,(key,i,pos,str)=>{
    const k=Number(i), value=fieldValue(s,k,mode)
    if(str.slice(pos-8,pos)==='"mailto:') return html(s.fields[k])
    let x=mode==='edit' ? '<span data-slot="'+k+'">'+value+'</span>' : value
    const url=safeURL(s.links[k])
    if(url) x='<a href="'+html(url)+'" rel="noopener noreferrer" target="_blank">'+x+'</a>'
    return x
  })
  if(t===68 && s.timelineLogos) {
    let index=0
    block=block.replace(/<div class="station [^"]+"[^>]*>/g,tag=>{
      const i=index++,data=s.timelineLogos[i]
      if(!data) return tag
      const source=mode==='md' || mode==='export'
        ? ' src="'+(mode==='md'?logoPath(data,n,i):data)+'"'
        : ' data-logo="'+i+'"'
      return tag+'<img class="timeline-logo"'+source+' alt="">'
    })
  }
  if(fig(t)) {
    let position=0
    block=block.replace(/<div class="slot">[\s\S]*?<\/div>/g,orig=>{
      const key=slots[t][position++]
      const pic=s.images[key]
      if(!pic) return orig
      const source=mode==='md' || mode==='export'
        ? ' src="'+(mode==='md'?imagePath(s,n,key):pic.data)+'"'
        : ' data-picture="'+key+'"'
      const id=mode==='edit' ? ' data-slot="'+key+'"' : ''
      return '<img'+id+source+' alt="'+html(pic.alt)+'">'
    })
  }
  if(mode!=='md') {
    const event=html(slides[0].fields[3])
    const author=html(slides[0].fields[5].trim().split(/\s+/).pop())
    const counter=author+' '+(n+1)+'/'+slides.length
    const footer='<div class="colloquium-footer"><div class="colloquium-footer-left">'+event+'</div><div class="colloquium-footer-center">'+html(title())+'</div><div class="colloquium-footer-right colloquium-footer-nav"><span class="colloquium-counter">'+counter+'</span></div></div>'
    block=block.replace('</section>',()=>footer+'</section>')
  }
  return block
}
function slideHTML(s,i) {
  const slot=fill(s,i,'export')
  const cls=i===0?' active':''
  const raw=uri64(fill(s,i,'md'))
  return slot.replace(/<section class="([^"]+)"/,(m,name)=>'<section class="'+name+cls+'" data-index="'+i+'" data-colloquium-md="'+raw+'"')
}
function* htmlParts() {
  const head=kit.head.replace(/<title>.*?<\/title>/,()=>'<title>'+html(title())+'</title>')
  const libs=all(document,'script[data-library]').map(k=>k.outerHTML).join('\n')
  const end=kit.end.replace(/data-main-slides="\d+"/,'data-main-slides="'+slides.length+'"').replace(/>1 \/ \d+</,'>1 / '+slides.length+'<')
  yield head+el('deck-css').outerHTML+libs+el('third-party-notices').outerHTML+kit.body
  for(const [i,slide] of slides.entries()) yield (i?'\n':'')+slideHTML(slide,i)
  yield end
}
function markdown() {
  const front=kit.front.replace(/^title: .+$/m,()=>'title: '+JSON.stringify(title())).replace(/^author: .+$/m,()=>'author: '+JSON.stringify(slides[0].fields[5])).replace(/^  left: .+$/m,()=>'  left: '+JSON.stringify(slides[0].fields[3])).replace(/^  center: .+$/m,()=>'  center: '+JSON.stringify(title()))
  return front.replace(/^  right: .+$/m,()=>'  right: '+JSON.stringify(slides[0].fields[5].trim().split(/\s+/).pop()+' {n}/{N}'))+'\n---\n\n'+slides.map((s,i)=>fill(s,i,'md')).join('\n\n---\n\n')+'\n'
}
function fit(sheet) {
  const slide=sheet.firstElementChild
  if(!slide) return
  slide.style.transform='scale('+(sheet.getBoundingClientRect().width/1280)+')'
  for(const display of all(slide,'.katex-display')) {
    display.style.fontSize=''
    const natural=display.querySelector('.katex').scrollWidth
    if(natural>display.clientWidth && display.clientWidth) display.style.fontSize=(100*display.clientWidth/natural)+'%'
  }
}
function draw(host,s,index,editing=false,playing=false) {
  host.innerHTML=fill(s,index,playing?'live':editing?'edit':'mini')
  const slide=host.firstElementChild
  slide.classList.add('active')
  for(const image of all(slide,'img[data-picture]')) image.src=s.images[image.dataset.picture].data
  for(const image of all(slide,'img[data-logo]')) image.src=s.timelineLogos[image.dataset.logo]
  if(editing && s.layout===68) {
    all(slide,'.station').forEach((station,i)=>{
      const control=document.createElement('button')
      control.type='button'
      control.dataset.marker=i
      control.title='Edit logo for '+station.querySelector('h3').textContent
      control.setAttribute('aria-label',control.title)
      station.prepend(control)
    })
  }
  if(!playing) for(const step of all(slide,'.career-map .fragment')) step.classList.add('visible')
  if(editing) {
    for(const node of all(host,'.slot, .math, code, h1 strong, .year')) {
      const field=node.querySelector('[data-slot]')
      if(!field) continue
      node.dataset.slot=field.dataset.slot
      node.textContent=field.textContent
    }
    if(answer) host.querySelector('.fragment')?.classList.add('visible')
    for(const a of all(host,'a')) a.tabIndex=-1
    for(const item of all(host,'[data-slot]')) {
      item.tabIndex=0
      item.role='button'
      item.setAttribute('aria-label','Edit '+(item.tagName==='IMG' ? 'figure' : item.textContent))
    }
  }
  if(!editing && !playing) for(const a of all(host,'a')) {a.tabIndex=-1; a.removeAttribute('href')}
  for(const node of all(host,'.math')) katex.render(node.textContent.trim(),node,{displayMode:node.classList.contains('block'),throwOnError:false})
  for(const node of all(host,'pre code')) {
    node.innerHTML=hljs.highlight(node.textContent.replace(/\n$/,''),{language:'python'}).value
    node.classList.add('hljs')
  }
  fit(host)
}
function stopDrag() {
  dragIndex=null
  for(const node of all(el('strip'),'[data-side], .moving')) {
    delete node.dataset.side
    node.classList.remove('moving')
  }
}
function thumb(s,index,gallery) {
  const btn=document.createElement('button')
  btn.type='button'
  btn.setAttribute('aria-label',gallery?'Add '+frames[s.layout].name:
    'Slide '+(index+1)+' of '+slides.length+', '+frames[s.layout].name+', '+s.fields[0])
  btn.innerHTML='<div class="mini" aria-hidden="true"></div><div class="mini-caption">'+(gallery?'':'<small>'+num(index)+'</small>')+frames[s.layout].name+'</div>'
  btn.onclick=()=>{
    if(gallery) {
      el('picker').close()
      addSlide(fresh(s.layout))
    } else select(index)
  }
  if(!gallery) {
    btn.dataset.index=index
    if(index>0 && index<slides.length-1) {
      btn.draggable=true
      btn.ondragstart=e=>{
        dragIndex=index
        e.dataTransfer.setData('text/plain',String(index))
        e.dataTransfer.effectAllowed='move'
        btn.classList.add('moving')
      }
      btn.ondragend=stopDrag
      btn.ondragover=e=>{
        if(dragIndex===null || dragIndex===index) return
        e.preventDefault()
        e.dataTransfer.dropEffect='move'
        btn.dataset.side=dragIndex<index?'after':'before'
      }
      btn.ondragleave=()=>{delete btn.dataset.side}
      btn.ondrop=e=>{
        if(dragIndex===null) return
        e.preventDefault()
        e.stopPropagation()
        const origin=dragIndex
        stopDrag()
        if(index===origin) return
        select(origin)
        moveTo(index)
      }
    }
  }
  btn.dataset.layout=s.layout
  btn.dataset.number=index
  ;(gallery?galleryObserver:stripObserver).observe(btn)
  return btn
}
const hints=[
  'Click any text to edit it. The contact details also update on the last slide.',
  'Click a year, milestone or question to edit it.',
  'Duplicate this divider for each year you want to cover.',
  'Click the highlighted phrase to change the emphasis.',
  'Click the figure to replace it. Add a paper link in the author line.',
  'Use the same task for both methods.',
  'Click the equation or a symbol to edit its LaTeX.',
  'Use Show answer to edit the reveal. In Play, press the right arrow to reveal it.',
  'Click the code to edit it. Python syntax is highlighted automatically.',
  'Drop a figure here or click its placeholder. Click the source to add a link.',
  'Click either figure to replace it. Keep axis scales consistent across plots.',
  'Click a cell to enter a value. Include units in the column headings.',
  'Click a heading or sentence to edit it.',
  'Click a title to add a link to the paper or tutorial.',
  'Your name and email stay in sync with the cover.',
  'Click the figure to replace it or the citation to change the link. In Play, click the figure to enlarge it.',
  'Click a bullet to edit it. In Play, click the graph to enlarge it or the caption to open the original figure.'
]
hints[68]='Click a marker to add a logo. In Play, use → to reveal each step from the bottom up.'
function checkBounds() {
  const slide=el('canvas').firstElementChild
  if(!slide || !slide.offsetWidth) return
  const box=slide.getBoundingClientRect()
  const scale=box.width/1280
  if(!scale) return
  const bottom=slide.classList.contains('slide--title')?703:slide.querySelector('.study:not(.lesson):not(.recipe)')?672:645
  let issue=false
  for(const item of all(slide,'[data-slot], .katex-display .katex-html, h2, h3, p, td, th')) {
    if(item.closest('.paperlink')) continue
    const rect=(item.closest('.headshot') || item).getBoundingClientRect()
    if(!rect.width || !rect.height) continue
    const limit=item.closest('figcaption,.source')?Math.max(bottom,666):bottom
    if((rect.bottom-box.top)/scale>limit || (rect.right-box.left)/scale>1252 || rect.left<box.left || rect.top<box.top) issue=true
  }
  if(slide.querySelector('.speaker')) {
    const heading=slide.querySelector('h1')
    if(heading.scrollWidth>slide.clientWidth-140 || heading.getBoundingClientRect().bottom>slide.querySelector('.speaker').getBoundingClientRect().top) issue=true
    const sub=slide.querySelector('.slide-content > p')
    if(sub && sub.getBoundingClientRect().bottom>slide.querySelector('.speaker').getBoundingClientRect().top) issue=true
  }
  if(slide.querySelector('figure')) {
    if(all(slide,'figure > .slot,figure > img').some(box=>box.clientHeight<110)) issue=true
  }
  el('tip').classList.toggle('issue',issue)
  el('tip').textContent=issue?'Some content may not fit. Shorten the text or split this slide.':answer?'Click the answer to edit it. Press Hide answer to return.':hints[current().layout] || (fig(current().layout)?'Click a figure to replace it or a citation to change its link. In Play, click the figure to enlarge it.':'Click any text to edit it. Click a citation to edit its source link.')
}
function stage() {
  const t=current().layout
  el('docname').textContent=title()
  document.title=title()+' • Colloquium'
  el('layout').textContent=frames[t].name
  el('where').textContent=num(at)+' / '+String(slides.length).padStart(2,'0')
  el('earlier').disabled=at<=1 || pinned()
  el('later').disabled=at>=slides.length-2 || pinned()
  el('dupe').disabled=pinned()
  el('remove').disabled=pinned()
  el('undo').disabled=!undo.length
  el('redo').disabled=!redo.length
  el('flip').hidden=t!==7
  el('flip').textContent=answer?'Hide answer':'Show answer'
  el('notes').value=current().notes || ''
  report()
  paintNavigator(true)
  draw(el('canvas'),current(),at,true)
  checkBounds()
}
const nearby=new Map()
let railFrame=0
let railExtent=0
function clearNavigator() {
  cancelAnimationFrame(railFrame)
  railFrame=0
  stripObserver.disconnect()
  nearby.clear()
  el('rail').replaceChildren()
}
function paintNavigator(revealSelection=false) {
  if(!ready || playing || printing) return
  const strip=el('strip'),rail=el('rail')
  const horizontal=matchMedia('(max-width:760px)').matches
  if(!horizontal) rail.style.width=''
  const extent=horizontal?148:Math.ceil((rail.clientWidth-12)*9/16)+43
  if(railExtent!==extent) revealSelection=true
  railExtent=extent
  const view=horizontal?strip.clientWidth:strip.clientHeight
  if(!view || extent<=0) return
  const size=slides.length*extent+'px'
  if(horizontal) {
    rail.style.width=size
    rail.style.height=''
  } else {
    rail.style.height=size
  }
  const axis=horizontal?'scrollLeft':'scrollTop'
  const inset=horizontal?5:4
  let offset=strip[axis]
  if(revealSelection) {
    const start=at*extent+inset
    if(start<offset) strip[axis]=start-inset
    else if(start+extent>offset+view) strip[axis]=start+extent-view
    offset=strip[axis]
  }
  const first=Math.max(0,Math.floor((offset-inset)/extent)-1)
  const last=Math.min(slides.length,Math.ceil((offset+view-inset)/extent)+1)
  const focused=rail.contains(document.activeElement)
  for(const [index,item] of nearby) {
    const row=slides[index]
    if(index===dragIndex) continue
    if(index<first || index>=last || item.cover!==slides[0].fields || item.count!==slides.length ||
        row.fields!==item.fields || row.images!==item.images || row.links!==item.links || row.timelineLogos!==item.logos) {
      stripObserver.unobserve(item.button)
      item.button.remove()
      nearby.delete(index)
    }
  }
  for(let i=last-1;i>=first;i--) {
    let item=nearby.get(i)
    if(!item) {
      const {fields,images,links}=slides[i]
      const button=thumb(slides[i],i,false)
      item={button,fields,images,links,logos:slides[i].timelineLogos,cover:slides[0].fields,count:slides.length}
      nearby.set(i,item)
      rail.insertBefore(button,nearby.get(i+1)?.button || null)
    }
    const button=item.button
    button.style.top=horizontal?'0':(i*extent)+'px'
    button.style.left=horizontal?(i*extent)+'px':'0'
    button.tabIndex=i===at?0:-1
    if(i===at) button.setAttribute('aria-current','page')
    else button.removeAttribute('aria-current')
  }
  if(focused && revealSelection) nearby.get(at)?.button.focus({preventScroll:true})
}
el('strip').addEventListener('scroll',()=>{
  if(!railFrame) railFrame=requestAnimationFrame(()=>{
    railFrame=0
    paintNavigator()
  })
},{passive:true})

function updateField(input,url) {
  const rows=slides.slice()
  function write(index,k) {
    const row=rows[index]
    const fields=row.fields.slice()
    fields[k]=input
    const links={...row.links}
    if(url) links[k]=url
    else delete links[k]
    rows[index]={...row,fields,links}
  }
  write(at,selected)
  if(contact(current().layout,selected)) {
    if(at===0) write(rows.length-1,selected-4)
    else write(0,selected+4)
  }
  change(rows)
}
function mathPreview() {
  const node=el('sample')
  node.replaceChildren()
  if(node.hidden) return
  try {
    katex.render(el('value').value,node,{displayMode:selected===1 || current().layout===35,throwOnError:true})
    el('fieldhint').textContent='Enter LaTeX without dollar signs.'
    el('fieldhint').classList.remove('issue')
  } catch {
    el('fieldhint').textContent='Check the LaTeX. The expression could not be displayed.'
    el('fieldhint').classList.add('issue')
  }
}
function beginEdit(node) {
  if(!node) return
  selected=Number(node.dataset.slot)
  if(node.matches('.slot,img')) return openImage(null,selected)
  const s=current(), t=s.layout, k=selected
  const formula=math(t,k), python=code(t,k), input=el('value')
  el('fieldname').textContent=formula?'Edit LaTeX':python?'Edit Python':email(t,k)?'Edit email':year(t,k)?'Edit year':canLink(t,k)?'Edit reference':node.closest('th,td')?'Edit table cell':node.closest('h1,h2,h3')?'Edit heading':'Edit text'
  input.value=s.fields[k]
  input.classList.toggle('mono',formula || python)
  input.rows=python?8:formula?3:input.value.length<43?1:3
  input.spellcheck=!(formula || python || email(t,k))
  el('linklabel').hidden=!canLink(t,k)
  el('link').value=s.links[k] || ''
  el('link').disabled=el('linklabel').hidden
  el('fieldhint').classList.remove('issue')
  el('fieldhint').textContent=emphasis(t,k)?'Use **bold** to emphasize a phrase. Press Enter to apply.':python?'Use short lines so the code stays readable on a projector.':contact(t,k)?'This also updates the other contact slide.':year(t,k)?'Use a four-digit year.':'Press Enter to apply or Esc to cancel.'
  el('sample').hidden=!formula
  mathPreview()
  el('edit').showModal()
  input.focus()
  input.select()
}
el('value').oninput=mathPreview
el('fieldform').onsubmit=e=>{
  e.preventDefault()
  const t=current().layout,k=selected
  const raw=el('value').value
  const input=code(t,k)?raw.trimEnd():raw.trim().replace(/\s*\n\s*/g,' ')
  const url=el('link').value.trim()
  let problem=''
  if(!input.trim()) problem='Enter some text or press Cancel.'
  else if(year(t,k) && !/^\d{4}$/.test(input)) problem='Enter a four-digit year.'
  else if(email(t,k) && !/^[a-zA-Z0-9._+-]+@[\w.-]+\.[a-zA-Z]{2,}$/.test(input)) problem='Check the email address.'
  else if(code(t,k) && /(^|\n)\s*\x60{3}/.test(input)) problem='Paste the Python code without Markdown fences.'
  else if(url && !safeURL(url)) problem='Use an http or https link.'
  if(math(t,k)) {
    try { katex.renderToString(input,{throwOnError:true,displayMode:k===1 || t===35}) }
    catch { problem='Check the LaTeX before applying the change.' }
  }
  if(problem) {
    el('fieldhint').classList.add('issue')
    el('fieldhint').textContent=problem
    return
  }
  el('edit').close()
  if(input!==current().fields[k] || safeURL(url)!==(current().links[k] || '')) updateField(input,safeURL(url))
}
el('value').onkeydown=e=>{
  if(e.key==='Enter' && !e.isComposing && (!code(current().layout,selected) || e.metaKey || e.ctrlKey)) {
    e.preventDefault()
    el('fieldform').requestSubmit()
  }
}
const accepted={'image/avif':'avif','image/png':'png','image/jpeg':'jpg','image/webp':'webp','image/svg+xml':'svg'}
const imageData=/^data:image\/(png|jpeg|webp|avif|svg\+xml);base64,[a-zA-Z0-9+/]+=*$/
function imageView() {
  const drop=el('drop')
  drop.replaceChildren()
  if(imgDraft) {
    const image=new Image()
    image.src=imgDraft.data
    image.alt=imgDraft.alt
    drop.append(image)
  }
  const caption=document.createElement('span')
  const kind=logoIndex===null?'figure':'logo'
  caption.textContent=imgDraft?'Choose another '+kind:'Choose a '+kind+' or drop it here'
  const hint=document.createElement('small')
  hint.textContent='PNG, JPEG, WebP, AVIF or SVG'
  drop.append(caption,hint)
  el('clearimg').hidden=logoIndex===null?!current().images[imageKey]:!current().timelineLogos?.[logoIndex]
  el('clearimg').textContent='Remove '+kind
  el('setimg').disabled=!imgDraft
}
function openImage(file,key,marker=null) {
  logoIndex=marker
  const keys=slots[current().layout]
  imageKey=keys.includes(key)?key:keys.find(k=>!current().images[k]) || keys[0]
  el('imagecaption').textContent=current().layout===68?(imageKey===keys[0]?'First portrait':'Second portrait'):keys.length>1?(imageKey===keys[0]?'Left figure':'Right figure'):'Figure'
  imgDraft=current().images[imageKey]
  if(logoIndex!==null) {
    el('imagecaption').textContent='Timeline logo '+(logoIndex+1)
    const data=current().timelineLogos?.[logoIndex]
    imgDraft=data?{data}:null
  }
  el('alttext').hidden=logoIndex!==null
  el('alttext').labels[0].hidden=logoIndex!==null
  el('alttext').value=imgDraft?.alt || ''
  el('filehint').textContent=''
  el('file').value=''
  imageView()
  el('imagebox').showModal()
  if(file) loadPicture(file)
}
async function loadPicture(file) {
  if(!file) return
  const ticket=++fileVersion
  const message=el('filehint')
  message.classList.remove('issue')
  message.textContent='Loading figure…'
  el('setimg').disabled=true
  try {
    if(!accepted[file.type]) throw new Error('Choose a PNG, JPEG, WebP, AVIF or SVG image.')
    if(file.size>24*1024*1024) throw new Error('Choose an image smaller than 24 MB for this slide.')
    const data=await new Promise((resolve,reject)=>{
      const r=new FileReader()
      r.onload=()=>resolve(r.result)
      r.onerror=()=>reject(new Error('This file could not be read.'))
      r.readAsDataURL(file)
    })
    const test=new Image()
    test.src=data
    await test.decode()
    if(ticket!==fileVersion) return
    imgDraft={ext:accepted[file.type],data,alt:''}
    const edge=logoIndex===null?2400:512
    if(Math.max(test.naturalWidth,test.naturalHeight)>edge && file.type!=='image/svg+xml'){
      const limit=edge/Math.max(test.naturalWidth,test.naturalHeight)
      const bitmap=document.createElement('canvas')
      bitmap.width=Math.max(1,Math.round(test.naturalWidth*limit))
      bitmap.height=Math.max(1,Math.round(test.naturalHeight*limit))
      bitmap.getContext('2d').drawImage(test,0,0,bitmap.width,bitmap.height)
      const mime=file.type==='image/jpeg'?'image/jpeg':'image/png'
      imgDraft={ext:accepted[mime],data:bitmap.toDataURL(mime,.93),alt:''}
      bitmap.width=bitmap.height=0
    }
    el('alttext').value=''
    message.textContent=''
    imageView()
  } catch (err) {
    if(ticket!==fileVersion) return
    message.classList.add('issue')
    message.textContent=err.message || 'Select a different image.'
    el('setimg').disabled=!imgDraft
  }
}
function putImage(img) {
  el('imagebox').close()
  const rows=slides.slice()
  if(logoIndex!==null) {
    const timelineLogos=Array.from({length:6},(_,i)=>current().timelineLogos?.[i] || null)
    timelineLogos[logoIndex]=img?.data || null
    rows[at]={...current(),timelineLogos}
  } else {
    const images={...current().images}
    if(img) images[imageKey]=img
    else delete images[imageKey]
    rows[at]={...current(),images}
  }
  change(rows,at,answer,pictureSet(rows))
}
el('imageform').onsubmit=e=>{
  e.preventDefault()
  if(imgDraft) putImage({...imgDraft,alt:el('alttext').value.trim()})
}
el('clearimg').onclick=()=>putImage(null)
el('imagebox').onclose=()=>{fileVersion++;imgDraft=null;el('file').value='';el('drop').replaceChildren()}
el('drop').onclick=()=>el('file').click()
el('file').onchange=e=>loadPicture(e.target.files[0])
document.addEventListener('dragover',e=>{
  e.preventDefault()
  if(dragIndex===null && fig(current().layout) && !document.querySelector('dialog[open]') && e.target.closest('#canvas')) el('canvas').classList.add('dragging')
})
el('canvas').ondragleave=()=>el('canvas').classList.remove('dragging')
document.addEventListener('drop',e=>{
  e.preventDefault()
  el('canvas').classList.remove('dragging')
  if(transfer || playing || printing) return
  const file=e.dataTransfer.files[0]
  if(!file) return
  if(el('imagebox').open) loadPicture(file)
  else if(!document.querySelector('dialog[open]') && fig(current().layout)) {
    const marker=e.target.closest('[data-marker]')
    const key=e.target.closest('.slot,figure img,.headshot img')?.dataset.slot
    openImage(file,Number(key),marker?Number(marker.dataset.marker):null)
  }
  else if(!document.querySelector('dialog[open]')) note('Choose a slide with a figure first.')
})
document.addEventListener('paste',e=>{
  if(transfer || playing || printing) return
  const file=e.clipboardData.files[0]
  if(!file || !fig(current().layout)) return
  if(el('imagebox').open) loadPicture(file)
  else if(!document.querySelector('dialog[open]')) openImage(file)
})
function save() {send('save')}
function printDeck() {send('pdf')}
function preview() {send('play')}
function exportsOpen(state) {
  el('options').hidden=!state
  el('export').setAttribute('aria-expanded',String(state))
}
function archive() {
  const images={...kit.assets}
  for(const [n,s] of slides.entries()){
    for(const [key,pic] of Object.entries(s.images)) images[imagePath(s,n,key).slice(7)]=pic.data
    s.timelineLogos?.forEach((data,i)=>{
      if(data) images[logoPath(data,n,i).slice(7)]=data
    })
  }
  return {markdown:markdown(),theme:kit.theme,guide:kit.guide,images,notices:JSON.parse(el('third-party-notices').textContent)}
}
function* documentParts() {
  yield '{"version":1,"slides":['
  for(const [i,slide] of slides.entries()) yield (i?',':'')+JSON.stringify(slide)
  yield '],"at":'+at+'}'
}
function* fileParts(kind) {
  if(kind==='zip') {
    const {markdown,theme,guide,images,notices}=archive()
    yield {name:'slides.md',content:markdown}
    yield {name:'theme.css',content:theme}
    yield {name:'README.md',content:guide}
    for(const [name,content] of Object.entries(notices)) yield {name:'assets/'+name,content}
    for(const [name,content] of Object.entries(images)) yield {name:'assets/'+name,content,encoded:true}
    return
  }
  let buffer=''
  for(const part of kind==='html'?htmlParts():documentParts()) {
    buffer+=part
    if(buffer.length>=512*1024) {
      yield {content:buffer}
      buffer=''
    }
  }
  if(buffer) yield {content:buffer}
}
let transfer=null
function beginTransfer(kind) {
  if(transfer || !['open','save','html','zip'].includes(kind)) throw Error('Cannot start the file transfer.')
  transfer=kind==='open'?[]:fileParts(kind)
  document.body.inert=true
}
function receive(text) {
  transfer.push(text)
}
function finishOpening(importing) {
  let state=transfer.join('')
  endTransfer()
  if(importing) {
    const marker='<script type="application/json" id="saved">'
    const start=state.indexOf(marker)
    const end=state.indexOf('<\/script>',start+marker.length)
    if(start<0 || end<0) throw Error('Choose an editable Colloquium HTML copy. Exported slides contain no editable document.')
    state=state.slice(start+marker.length,end)
  }
  return load(state.replace(/^\uFEFF/,''),!importing)
}
function nextPart() {
  const {value,done}=transfer.next()
  return done?{done:true}:value
}
function endTransfer() {
  transfer=null
  document.body.inert=false
}
el('canvas').onclick=e=>{
  e.preventDefault()
  const marker=e.target.closest('[data-marker]')
  if(marker) return openImage(null,null,Number(marker.dataset.marker))
  beginEdit(e.target.closest('[data-slot]'))
}
el('canvas').onkeydown=e=>{
  if(e.target.closest('[data-marker]')) return
  if(['Enter',' '].includes(e.key)) {
    e.preventDefault()
    beginEdit(e.target.closest('[data-slot]'))
  }
}
el('undo').onclick=()=>restore(undo,redo)
el('redo').onclick=()=>restore(redo,undo)
function filterLayouts(){
  const query=el('search').value.trim().toLowerCase()
  galleryObserver.disconnect()
  el('catalog').replaceChildren(...frames.flatMap((t,i)=>i===0||i===14||!t.name.toLowerCase().includes(query)?[]:[thumb(fresh(i),i,true)]))
  el('catalog').scrollTop=0
}
el('add').onclick=()=>{
  el('picker').showModal()
  el('search').value=''
  filterLayouts()
  el('search').focus()
}
el('picker').onclose=()=>{galleryObserver.disconnect();el('catalog').replaceChildren()}
el('search').oninput=filterLayouts
el('dupe').onclick=()=>{if(!pinned()) addSlide(current())}
el('remove').onclick=remove
el('earlier').onclick=()=>moveTo(at-1)
el('later').onclick=()=>moveTo(at+1)
el('flip').onclick=()=>{answer=!answer;stage()}
el('preview').onclick=preview
el('save').onclick=save
el('export').onclick=()=>exportsOpen(el('options').hidden)
el('showfile').onclick=()=>send('html')
el('printfile').onclick=printDeck
el('sourcefile').onclick=()=>send('zip')
for(const btn of all(document,'[data-close]')) btn.onclick=()=>btn.closest('dialog').close()
document.addEventListener('click',e=>{
  if(!e.target.closest('#export')) exportsOpen(false)
  if(e.target.tagName==='DIALOG') {
    const b=e.target.getBoundingClientRect()
    if(e.clientX<b.left || e.clientX>b.right || e.clientY<b.top || e.clientY>b.bottom) e.target.close()
  }
})
document.addEventListener('keydown',e=>{
  if(transfer) return
  if(document.querySelector('dialog[open]') || e.target===el('notes')) return
  if(playing || printing) return playerKey(e)
  const key=e.key.toLowerCase()
  if(e.ctrlKey || e.metaKey) {
    if(key==='/') {
      e.preventDefault()
      return command('shortcuts')
    }
    if(key==='k' || key==='f') {
      e.preventDefault()
      return command(key==='k'?'actions':'find')
    }
    if(['z','y','d','s','p'].includes(key)) e.preventDefault()
    if(key==='z') e.shiftKey?restore(redo,undo):restore(undo,redo)
    if(key==='y') restore(redo,undo)
    if(key==='d' && !pinned()) addSlide(current())
    if(key==='s') save()
    if(key==='p') printDeck()
    return
  }
  if(key==='?') {
    e.preventDefault()
    return command('shortcuts')
  }
  if(key==='escape') exportsOpen(false)
  if(key==='home' || key==='end') {
    e.preventDefault()
    select(key==='home'?0:slides.length-1)
  }
  if(['arrowleft','arrowup','arrowright','arrowdown'].includes(key)) {
    e.preventDefault()
    select(at+(['arrowleft','arrowup'].includes(key)?-1:1))
  }
})
let playing=false
let printing=false
let position=0
let fragment=0
let jump=''
let jumpTimer
let controlsTimer
let ready=false
let notesRow=null
function lazy(root,library){
  return new IntersectionObserver(entries=>{
    for(const e of entries){
      const b=e.target
      if(!b.isConnected) continue
      const box=b.firstElementChild
      if(!e.isIntersecting || playing || printing){box.replaceChildren();continue}
      const index=Number(b.dataset.number)
      const row=library?fresh(index):slides[index]
      if(row && !box.firstElementChild) draw(box,row,index)
    }
  },{root,rootMargin:'95px 0px'})
}
const stripObserver=lazy(el('strip'),false)
const galleryObserver=lazy(el('catalog'),true)
function report(){
  const dirty=!lastSave.has(slides)
  el('status').textContent=dirty?'Edited':onDisk?'Saved':'Unsaved'
  if(ready) send('state',{dirty,position:at,count:slides.length,title:title()})
}
function resize(){
  if(printing || playing){sizePlayer();return}
  paintNavigator()
  const size=el('work').getBoundingClientRect()
  const width=Math.min(size.width,size.height*16/9)
  if(!width || !ready) return
  el('canvas').style.width=width+'px'
  el('canvas').style.height=width*9/16+'px'
  fit(el('canvas'))
  all(document,'.mini:not(:empty)').forEach(fit)
  checkBounds()
}
const palette=installActions({
  el,frames,command,send,select,slides:()=>slides,position:()=>at,add:layout=>addSlide(fresh(layout))
})
el('quick').onclick=()=>command('actions')
el('where').onclick=()=>command('find')
const topics=['help','markdownHelp','shortcuts']
function guide(topic) {
  const dialog=el('handbook')
  for(const page of all(dialog,'[data-guide]')) page.hidden=page.dataset.guide!==topic
  for(const button of all(dialog,'[data-topic]')) button.setAttribute('aria-pressed',String(button.dataset.topic===topic))
  if(!dialog.open) dialog.showModal()
  dialog.querySelector('.guide-content').scrollTop=0
  dialog.querySelector('[aria-pressed="true"]').focus({preventScroll:true})
}
el('open-help').onclick=()=>command('help')
for(const button of all(el('handbook'),'[data-topic]')) button.onclick=()=>guide(button.dataset.topic)
for(const button of all(el('handbook'),'[data-run]')) button.onclick=()=>{
  el('handbook').close()
  send(button.dataset.run)
}
function canAct(action) {
  return !transfer && !playing && !printing && (!document.querySelector('dialog[open]') ||
    (el('palette').open && ['actions','find'].includes(action)) ||
    (el('handbook').open && topics.includes(action)))
}
function command(action){
  if(action==='stop'){stop();return}
  if(!canAct(action)) return false
  exportsOpen(false)
  if(action==='actions' || action==='find') palette.open(action==='find'?'slides':'all')
  if(topics.includes(action)) guide(action)
  if(action==='notes') el('notes-toggle').click()
  if(action==='new' || action==='sample'){
    const cover=fresh(0)
    cover.fields.splice(0,5,'New','presentation',String(new Date().getFullYear()),'Research seminar','Add a subtitle')
    const empty={slides:[cover,fresh(3),fresh(14)],at:0}
    load(action==='sample'?saved:empty,false)
  }
  if(action==='play' || action==='begin') start(action==='begin'?0:at)
  if(['undo','redo','add','dupe','remove','earlier','later'].includes(action)) el(action).click()
  return true
}
function validate(s){
  if(s?.version!==undefined && s.version!==1) throw Error('This presentation needs a different version of Colloquium.')
  if(!s || !Array.isArray(s.slides) || s.slides.length<2 || s.slides[0]?.layout!==0 || s.slides.at(-1)?.layout!==14) throw Error('Choose a Colloquium presentation or a compatible editable HTML copy.')
  for(const [index,row] of s.slides.entries()){
    if(!row || (index>0 && index<s.slides.length-1 && [0,14].includes(row.layout))) throw Error('Invalid slide order.')
    const template=frames[row.layout]
    if(!Number.isInteger(row.layout) || !template || !Array.isArray(row.fields) || row.fields.length!==template.fields.length || !row.fields.every(v=>typeof v==='string')) throw Error('This deck uses an incompatible slide layout.')
    if(!row.images || !row.links || typeof row.images!=='object' || typeof row.links!=='object' || !Object.values(row.links).every(link=>typeof link==='string')) throw Error('Invalid slide data.')
    for(const [k,pic] of Object.entries(row.images)){
      if(!slots[row.layout]?.includes(Number(k)) || !pic || typeof pic.data!=='string' || typeof pic.alt!=='string' || !/^(png|jpe?g|webp|avif|svg)$/.test(pic.ext) || !imageData.test(pic.data)) throw Error('An image could not be loaded.')
    }
    if(row.timelineLogos!==undefined && (row.layout!==68 || !Array.isArray(row.timelineLogos) ||
       row.timelineLogos.length>6 || !row.timelineLogos.every(data=>data===null || data==='' ||
         (typeof data==='string' && imageData.test(data))))) throw Error('Invalid timeline logo.')
    if(row.notes!==undefined && typeof row.notes!=='string') throw Error('Invalid speaker notes.')
  }
}
function load(state,existing=true){
  if(typeof state==='string') state=JSON.parse(state)
  validate(state)
  slides=state.slides
  pictures=pictureSet(slides)
  at=Number.isInteger(state.at)?Math.min(slides.length-1,Math.max(0,state.at)):0
  answer=false
  notesRow=null
  onDisk=existing
  lastSave=new WeakSet([slides])
  undo.length=0
  redo.length=0
  ready=true
  stage()
  resize()
  return true
}
el('notes-toggle').onclick=()=>{
  const pane=el('notepane')
  pane.hidden=!pane.hidden
  el('notes-toggle').setAttribute('aria-expanded',String(!pane.hidden))
  if(!pane.hidden) el('notes').focus()
  else el('notes').blur()
  resize()
}
el('notes').oninput=()=>{
  if(notesRow!==current()){
    remember(undo,pictures)
  }
  redo.length=0
  slides=slides.slice()
  notesRow=slides[at]={...current(),notes:el('notes').value}
  el('undo').disabled=!undo.length
  el('redo').disabled=true
  report()
}
el('notes').onblur=()=>{notesRow=null}
for(const action of ['new','open','begin']) el(action).onclick=()=>send(action)
function sizePlayer(){
  if(!playing&&!printing)return
  const width=printing?Math.floor(Math.min(innerWidth,innerHeight*16/9)/16)*16:Math.min(innerWidth,innerHeight*16/9)
  el('player').style.width=width+'px'
  el('player').style.height=(width*9/16)+'px'
  fit(el('player'))
}
function fragments(){
  return all(el('player'),'[data-fragment-index]')
}
function reveal(){
  for(const node of fragments()) node.classList.toggle('visible',Number(node.dataset.fragmentIndex)<=fragment)
  el('step-back').disabled=position===0 && fragment===0
  el('play-count').textContent=(position+1)+' / '+slides.length
}
function hideControls(){
  clearTimeout(controlsTimer)
  el('transport').hidden=true
}
function showControls(){
  if(!playing || !el('resume').hidden || !el('zoom').hidden || jump) return
  clearTimeout(controlsTimer)
  el('transport').hidden=false
  controlsTimer=setTimeout(()=>{
    if(!el('transport').matches(':hover,:focus-within')) hideControls()
  },2400)
}
function cancelJump(){
  clearTimeout(jumpTimer)
  jump=''
  el('jump').hidden=true
}
function blankScreen(blank){
  cancelJump()
  hideControls()
  clearZoom()
  el('resume').hidden=!blank
  el('player').style.visibility=blank?'hidden':''
}
el('screen').onpointermove=e=>{
  if(e.clientY>innerHeight-145) showControls()
}
el('transport').onpointerleave=showControls
el('transport').onfocusout=showControls
el('transport').onclick=e=>{
  e.stopPropagation()
  const button=e.target.closest('button')
  if(!button) return
  const action=button.id
  button.blur()
  if(action==='step-back') advance(-1)
  if(action==='step-next') advance(1)
  if(action==='blank') blankScreen(true)
  if(action==='end-show') send('stop')
}
function show(index,complete=false){
  if(index<0 || index>=slides.length)return
  position=index
  const player=el('player')
  draw(player,slides[index],index,false,true)
  fragment=complete?fragments().length:0
  reveal()
  sizePlayer()
}
function enterStage(){
  document.body.classList.add('showing')
  el('screen').hidden=false
  el('canvas').replaceChildren()
  clearNavigator()
}
function start(index){
  playing=true
  document.activeElement?.blur()
  enterStage()
  show(index)
}
function clearZoom(){
  el('zoom').hidden=true
  el('zoom').replaceChildren()
}
function stop(){
  if(!playing && !printing)return
  if(playing) at=position
  playing=false
  printing=false
  blankScreen(false)
  el('screen').hidden=true
  el('player').replaceChildren()
  document.body.classList.remove('showing','printing')
  stage()
  resize()
}
function advance(step,skip=false){
  if(!playing)return
  cancelJump()
  if(!el('resume').hidden){blankScreen(false);return}
  if(!el('zoom').hidden){clearZoom();return}
  if(!skip && fragment+step>=0 && fragment+step<=fragments().length){
    fragment+=step
    reveal()
  } else if(position+step>=slides.length) send('stop')
  else show(position+step,step<0 || skip)
}
function goNumber(){
  if(jump) show(Number(jump)-1)
  cancelJump()
}
function playerKey(e){
  if(!playing || e.metaKey || e.ctrlKey || e.altKey) return
  if(e.key==='Tab'){
    if(el('resume').hidden) showControls()
    return
  }
  if(e.target.closest?.('#transport button') && ['Enter',' '].includes(e.key)) return
  e.preventDefault()
  hideControls()
  if(e.key.toLowerCase()==='b' && !e.repeat) return blankScreen(el('resume').hidden)
  if(!el('resume').hidden){
    if(e.key==='Escape') return send('stop')
    if(['Enter',' ','ArrowLeft','ArrowRight'].includes(e.key)) blankScreen(false)
    return
  }
  if(!el('zoom').hidden){clearZoom();return}
  if(e.key!=='Enter' && !/^\d$/.test(e.key)) cancelJump()
  if(e.key==='Escape' || e.key.toLowerCase()==='f')send('stop')
  else if(['ArrowRight',' ','PageDown'].includes(e.key))advance(1)
  else if(['ArrowLeft','PageUp'].includes(e.key))advance(-1)
  else if(e.key==='ArrowDown')advance(1,true)
  else if(e.key==='ArrowUp')advance(-1,true)
  else if(e.key==='Home')show(0)
  else if(e.key==='End')show(slides.length-1,true)
  else if(e.key==='Enter')goNumber()
  else if(/^\d$/.test(e.key)){
    clearTimeout(jumpTimer)
    jump=(jump+e.key).slice(-Math.max(4,String(slides.length).length))
    el('jump').hidden=false
    el('jump').textContent=jump
    jumpTimer=setTimeout(goNumber,1300)
  }
}
el('screen').onclick=e=>{
  if(!playing) return
  e.preventDefault()
  if(!el('resume').hidden) return blankScreen(false)
  hideControls()
  cancelJump()
  if(!el('zoom').hidden){clearZoom();return}
  const a=e.target.closest('a[href]')
  if(a) return send('link',{href:a.href})
  const image=e.target.closest('figure img')
  if(image){
    const large=new Image()
    large.src=image.getAttribute('src')
    el('zoom').replaceChildren(large)
    el('zoom').hidden=false
    return
  }
  advance(e.clientX<innerWidth/3?-1:1)
}
async function printPage(index){
  if(!printing){
    printing=true
    document.body.classList.add('printing')
    enterStage()
  }
  show(index,true)
  const player=el('player')
  await document.fonts.ready
  await Promise.all(all(player,'img').map(img=>img.decode()))
  sizePlayer()
  const area=player.getBoundingClientRect()
  const links=all(player,'a[href]').flatMap(a=>Array.from(a.getClientRects()).map(r=>({href:a.href,x:r.x-area.x,y:r.y-area.y,w:r.width,h:r.height})))
  return {width:area.width,links}
}
window.studio={
  command,load,printPage,beginTransfer,receive,finishOpening,nextPart,endTransfer,
  portable:()=>Array.from(htmlParts()).join(''),
  source:()=>JSON.stringify(archive()),
  snapshot:()=>JSON.stringify({version:1,slides,at}),
  saved:()=>{lastSave=new WeakSet([slides]);onDisk=true;notesRow=null;report();note('Saved')},
  notify:note,
  canAct,
  metadata:()=>({count:slides.length,title:title(),dirty:!lastSave.has(slides),position:at}),
  advance,
  select
}
const observer=new ResizeObserver(resize)
for(const id of ['work','strip','picker']) observer.observe(el(id))
window.addEventListener('resize',resize)
document.fonts.ready.then(resize)
send('ready')
})()
