from playwright.sync_api import sync_playwright
import json, os, threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from functools import partial
from pathlib import Path
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root/'app')))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
shots=Path(os.environ.get('CANCHA_SCREENSHOTS','test-screenshots'));shots.mkdir(exist_ok=True)
players=[{'id':'p'+str(i),'name':'Jugador '+str(i),'gender':'M' if i%2==0 else 'F','category':'8va','active':True} for i in range(16)]
remote={'players':players,'history':[],'tournament':None,'hasData':True}
mock="window.canchaFirebase={isAdmin:async()=>true,loadState:async()=>("+json.dumps(remote)+"),replaceState:async()=>{},startSync:async(fn)=>{window.testRemote=fn},onAuthStateChanged:fn=>fn({uid:'fake',email:'demo@example.test'}),queueStateSync:(s)=>{window.testSaved=JSON.parse(JSON.stringify(s))},flushForUpdate:async()=>window.testSyncOK!==false, startBoard:()=>({listen:()=>{},close:()=>{},start:async()=>{}}),watchClub:(fn)=>{window.testClubListener=fn;fn(null);return ()=>{}},saveClub:async(value)=>{window.testClub=value;window.testClubListener(value)}};window.dispatchEvent(new Event('cancha-firebase-ready'));"
# Simulated Firestore command snapshots. The test explicitly relays snapshots
# between the two browser contexts; the real transaction/rule paths are tested separately.
hdmi_mock="""let hdmiDoc=null,hdmiListener=null;
window.testHDMIReceive=d=>{hdmiDoc=d;window.testHDMIDoc=d;hdmiListener?.(d,true)};
const hdmiBridge={
  watch(fn){hdmiListener=fn;fn(hdmiDoc,true);return ()=>{if(hdmiListener===fn)hdmiListener=null}},
  async claim(session,state){window.testHDMIReceive({owner:'fake',session,leaseAt:Date.now(),state,command:{seq:0,action:'none',value:0,at:Date.now()},ack:{seq:0,ok:true,message:''}})},
  async update(session,state,ack){window.testHDMIReceive({...hdmiDoc,leaseAt:Date.now(),state,ack:ack||hdmiDoc.ack})},
  async release(){window.testHDMIReceive(null)},
  async send(session,action,value){const seq=hdmiDoc.command.seq+1;window.testHDMIReceive({...hdmiDoc,command:{seq,action,value,at:Date.now()}});return seq}
};"""
mock=hdmi_mock+mock.replace("isAdmin:async()=>true","createHDMI:()=>hdmiBridge,isAdmin:async()=>true")
# WCAG relative luminance, with checks of rendered foreground/background pairs.
def contrast(page,selector,bg_selector,minimum=4.5):
  pair=page.evaluate('''([s,b])=>[getComputedStyle(document.querySelector(s)).color,getComputedStyle(document.querySelector(b)).backgroundColor]''',[selector,bg_selector])
  import re
  def lum(c):
    rgb=[int(x)/255 for x in re.findall(r'\d+',c)[:3]]
    v=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in rgb]
    return sum(x*y for x,y in zip(v,[.2126,.7152,.0722]))
  l1,l2=sorted(map(lum,pair))
  ratio=(l2+.05)/(l1+.05)
  assert ratio>=minimum,(selector,bg_selector,pair,ratio)
with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=['--no-sandbox'],**({'executable_path':os.environ['CANCHA_CHROMIUM']} if os.environ.get('CANCHA_CHROMIUM') else {}))
  page=browser.new_page(viewport={'width':1440,'height':900},service_workers='block')
  errors=[];page.on('pageerror',lambda e:(errors.append(str(e)),print('JS ERROR:',e,flush=True)));page.on('dialog',lambda d:d.accept())
  page.add_init_script('''window.testNativeState={open:false,second:true,fullscreen:false,page:0,pages:0,title:'',speed:15,zoom:100,controls:false,theme:0,paused:false,positions:false,matches:false,draw:false,award:false,view:'empty'};
  window.testNativeReport=()=>window.testNativeListener?.({...window.testNativeState});
  window.canchaNative={
    onDisplayStatus:fn=>window.testNativeListener=fn,
    displayStatus:async()=>({...window.testNativeState}),
    get:key=>localStorage.getItem(key),set:(key,value)=>localStorage.setItem(key,value),
    openDisplay:async(frame)=>{Object.assign(window.testNativeState,frame.hdmiPrefs||{},{open:true,second:true,fullscreen:true,page:1,pages:4,title:'Cuadro eliminatorio',draw:true,award:true,matches:true,positions:true,view:'draw'});window.testNativeReport();return true},
    displayFrame:data=>{if(!data){window.testNativeState.open=false;window.testNativeReport()}},
    displayCommand:async(action,value)=>{const s=window.testNativeState;
      if(action==='close')s.open=false;
      else if(['speed','zoom','theme'].includes(action))s[action]=value;
      else if(['fullscreen','paused','controls'].includes(action))s[action]=value===1;
      else if(action==='next')s.page=s.page%4+1;
      else if(action==='previous')s.page=(s.page+2)%4+1;
      window.testNativeReport();return {...s}
    },
    getVersion:()=> '3.4.4',checkForUpdates:()=>window.testUpdater({phase:'ready',version:'3.4.5',percent:100}),
    updateState:async()=>({phase:'idle',version:'',percent:0}),
    onUpdateStatus:fn=>window.testUpdater=fn,onPrepareUpdate:fn=>window.testPrepare=fn,
    installUpdate:()=>window.testInstallRequested=true
  }''')
  page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
  page.route('**/firebase-cloud.js',lambda r:r.fulfill(content_type='text/javascript',body=mock))
  page.goto(url+'/',wait_until='domcontentloaded')
  try:
    page.wait_for_function('cloudReady',timeout=10000)
  except Exception:
    print('Mensaje de acceso:',page.locator('#cloudGateMessage').inner_text(),flush=True)
    page.screenshot(path=str(shots/'error-acceso.png'));raise
  # Windows: names are converted in the actual persisted record, not just CSS.
  page.locator('.sidebar [data-view=players]').click()
  assert page.locator('#playersList').get_by_text('JUGADOR 0',exact=True).is_visible()
  page.locator('[data-player-category="p0"]').select_option('7va')
  assert page.evaluate("testSaved.players.find(p=>p.id==='p0').name")=='JUGADOR 0'
  page.locator('[data-player-category="p0"]').select_option('8va')

  page.locator('#playerName').fill('  joSé   núñEz  ')
  page.locator('#playerGender').select_option('M')
  page.locator('#playerForm button[type=submit]').click()
  assert page.evaluate("testSaved.players.some(p=>p.name==='JOSÉ NÚÑEZ')")
  assert page.evaluate("JSON.parse(localStorage.getItem('cancha-padel-manager-v3')).players.some(p=>p.name==='JOSÉ NÚÑEZ')")
  page.locator('#playerName').fill('josé núñez')
  page.locator('#playerGender').select_option('M')
  page.locator('#playerForm button[type=submit]').click()
  assert page.evaluate("state.players.filter(p=>playerKey(p.name)==='JOSÉ NÚÑEZ').length")==1
  assert 'ya está' in page.locator('#toast').inner_text()
  page.locator('#playerName').fill('')
  page.locator('.sidebar [data-view=overview]').click()
  page.locator('#clubSettingsBtn').click()
  assert page.locator('#clubName').input_value()=='3+1 PADEL'
  page.locator('#clubName').fill('Club de prueba')
  page.locator('#clubLogoFile').set_input_files(str(root/'app'/'icons'/'club-3mas1.png'))
  page.wait_for_function("!document.getElementById('clubSettingsSave').disabled")
  assert page.locator('#clubPreviewName').inner_text()=='Club de prueba'
  page.locator('#clubSettingsSave').click()
  page.wait_for_function("window.testClub?.name==='Club de prueba'")
  assert page.evaluate("window.testClub.logo.startsWith('data:image/png;base64,')")
  page.locator('#clubUseCancha').click()
  page.locator('#clubSettingsSave').click()
  page.wait_for_function("window.testClub?.logo==='cancha'")
  page.locator('#clubUseDefault').click()
  page.locator('#clubSettingsSave').click()
  page.wait_for_function("window.testClub?.logo==='default'")
  page.locator('#clubSettingsClose').click()
  page.locator('[data-action=new-tournament]:visible').first.click()
  page.locator('#tournamentModality').select_option('Femenino')
  page.locator('#draftPlayerA').select_option('p0')
  page.locator('#draftPlayerB').select_option('p1')
  page.locator('[data-action=add-draft-pair]').click()
  assert page.locator('#draftError').is_visible()
  print('Error de género visible:',page.locator('#draftError').inner_text())
  page.locator('#tournamentModality').select_option('Mixto')
  page.locator('#organizerName').fill('Guille')
  page.locator('#tournamentName').fill('Torneo de prueba')
  for i in range(0,16,2):
    page.locator('#draftPlayerA').select_option('p'+str(i))
    page.locator('#draftPlayerB').select_option('p'+str(i+1))
    page.locator('[data-action=add-draft-pair]').click()
  page.locator('#newTournamentForm button[type=submit]').click()
  page.wait_for_selector('.match-card')
  page.screenshot(path=str(shots/'cancha-zonas.png'))
  # Reject saving 6-6 without tiebreak and accept extended TB.
  def fill(m,a,b,tba='',tbb=''):
    for k,s,v in [('0','a',a),('0','b',b),('tie0','a',tba),('tie0','b',tbb)]:
      page.locator(f'[data-score-match="{m}"][data-score-set="{k}"][data-score-side="{s}"]').first.fill(str(v))
    page.locator(f'[data-action=save-score][data-id="{m}"]').first.click()
  m=page.evaluate('state.tournament.zones[0].matches[0].id')
  page.evaluate("testUpdater({phase:'downloading',version:'3.4.5',percent:78})")
  assert page.locator('#updateProgress').is_visible()
  page.screenshot(path=str(shots/'cancha-actualizando.png'))
  score=page.locator(f'[data-score-match="{m}"][data-score-set="0"][data-score-side="a"]')
  score.fill('6')
  assert page.evaluate('testPrepare()') is False
  score.fill('')
  page.evaluate("testUpdater({phase:'ready',version:'3.4.5',percent:100})")
  assert page.locator('#installUpdateBtn').is_visible()
  page.locator('#laterUpdateBtn').click()
  assert not page.locator('#updatePanel').is_visible()
  page.locator('#checkUpdatesBtn').click()
  assert page.locator('#updatePanel').is_visible()
  page.locator('#installUpdateBtn').click()
  assert page.evaluate('testInstallRequested') is True
  page.evaluate('window.testSyncOK=false')
  assert page.evaluate('testPrepare()') is False
  page.evaluate('window.testSyncOK=true')
  assert page.evaluate('testPrepare()') is True
  page.evaluate("testUpdater({phase:'blocked',version:'3.4.5',percent:100,message:'Prueba finalizada'})")
  page.locator('#laterUpdateBtn').click()
  fill(m,6,6)
  assert 'tie-break' in page.locator(f'[data-score-feedback="{m}"]').inner_text()
  fill(m,6,6,13,11)
  assert page.evaluate(f'findMatch("{m}").status')=='completed'
  # Generate rounds progressively and auto bracket.
  for _ in range(50):
    if page.evaluate('!!state.tournament.bracket'):break
    mid=page.evaluate('allZoneMatches().find(m=>m.status==="pending")?.id')
    assert mid, page.evaluate('JSON.stringify(state.tournament)')
    fill(mid,13,11)
  assert page.evaluate('!!state.tournament.bracket')
  print('Clasificados:',page.evaluate('qualifiedTeams().length'))
  page.evaluate('go("playoffs")')
  page.screenshot(path=str(shots/'cancha-playoffs.png'))
  for _ in range(25):
    mid=page.evaluate('state.tournament.bracket.rounds.flatMap(r=>r.matches).find(m=>m.status==="pending")?.id')
    if not mid:break
    fill(mid,6,4)
  assert page.evaluate('state.tournament.bracket.rounds.at(-1).matches[0].status')=='completed'
  d=page.evaluate('canchaBoard(state.tournament)')
  # Public screen, no Firebase network
  viewer=browser.new_page(viewport={'width':1366,'height':768},service_workers='block')
  viewer.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
  viewer.route('**/conexion-tv.js',lambda r:r.fulfill(content_type='text/javascript',body=''))
  viewer.goto(url+'/pantalla.html')
  viewer.evaluate('(d)=>screenBoard.show(d)',d)
  assert viewer.locator('#clubBrandName').inner_text()=='3+1 PADEL'
  assert viewer.locator('#organizer').inner_text()=='Organiza: Guille'
  assert viewer.locator('.gold-award').is_visible()
  assert viewer.locator('.silver-award').is_visible()
  viewer.screenshot(path=str(shots/'cancha-podio.png'))
  viewer.set_viewport_size({'width':390,'height':844})
  viewer.screenshot(path=str(shots/'cancha-podio-mobile.png'))
  page.set_viewport_size({'width':390,'height':844})
  page.evaluate('go("zones")')
  page.screenshot(path=str(shots/'cancha-zonas-mobile.png'))
  # Real viewer DOM: HDMI themes change the screen but never the public viewer.
  hdmi=browser.new_page(viewport={'width':1366,'height':768},service_workers='block')
  hdmi.on('pageerror',lambda e:(errors.append(str(e)),print('HDMI JS ERROR:',e,flush=True)))
  hdmi.add_init_script('''window.canchaDisplay={watch:fn=>window.testFrame=fn,watchCommands:fn=>window.testCommand=fn,report:v=>window.testDisplayState=v,toggle:()=>{}}''')
  hdmi.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
  hdmi.goto(url+'/pantalla.html')
  hdmi.evaluate('(d)=>testFrame({...d,hdmiPrefs:{theme:3,speed:15,zoom:100,controls:true}})',d)
  assert hdmi.locator('html').get_attribute('data-hdmi-theme')=='rose'
  assert viewer.locator('html').get_attribute('data-hdmi-theme') is None
  for theme in range(1,8):
    hdmi.evaluate('id=>testCommand({action:"theme",value:id})',theme)
    assert hdmi.evaluate('testDisplayState.theme')==theme
    contrast(hdmi,'.gold-award strong','.gold-award')
    contrast(hdmi,'.silver-award strong','.silver-award')
    hdmi.evaluate('testCommand({action:"draw",value:0})')
    contrast(hdmi,'.player.win','.player.win')
    contrast(hdmi,'.meta','.meta')
    hdmi.evaluate('testCommand({action:"award",value:0})')
    if theme in (1,3,4):hdmi.screenshot(path=str(shots/f'cancha-hdmi-tema-{theme}.png'))
  hdmi.evaluate('testCommand({action:"theme",value:0})')
  assert hdmi.locator('html').get_attribute('data-hdmi-theme')=='classic'
  hdmi.close()
  # Desktop appearance settings, including a closed HDMI and safe restore.
  page.set_viewport_size({'width':1440,'height':900})
  page.locator('#appearanceBtn').click()
  for theme in range(1,8):
    page.locator('#managerThemes [data-theme="'+str(theme)+'"]').click()
    assert page.evaluate('canchaAppearance.get()')==theme
    contrast(page,'#appearanceHeading','#appearanceDialog')
    contrast(page,'.theme-choice','.theme-choice')
    if theme in (2,3,4):page.screenshot(path=str(shots/f'cancha-windows-tema-{theme}.png'))
  page.locator('#managerThemes [data-theme="2"]').click()
  page.locator('#appearanceClose').click()
  contrast(page,'.score-box','.score-box')
  contrast(page,'.score-table th','.match-card')
  contrast(page,'.score-table .winner','.match-card')
  contrast(page,'.status-tag.qualified','.status-tag.qualified')
  contrast(page,'.status-tag.eliminated','.status-tag.eliminated')
  contrast(page,'.match-card.finished .status-tag','.match-card.finished .status-tag')
  page.screenshot(path=str(shots/'cancha-windows-oscuro-zonas.png'))
  page.locator('#appearanceBtn').click()
  page.locator('#localHDMIThemes [data-theme="4"]').click()
  page.wait_for_function('hdmiRemote.preferences().theme===4')
  assert page.evaluate('JSON.parse(localStorage.getItem("cancha-padel-manager-hdmi-prefs")).theme')==4
  assert page.evaluate('canchaAppearance.get()')==2
  page.locator('#managerThemes [data-theme="0"]').click()
  page.locator('#appearanceClose').click()
  # Web Manager entry point, authenticated mobile UI, no real Firebase data.
  mobile=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
  mobile.on('pageerror',lambda e:(errors.append(str(e)),print('MOBILE JS ERROR:',e,flush=True)))
  mobile.on('dialog',lambda d:d.accept())
  mobile.add_init_script("""localStorage.setItem('cancha-padel-manager-v3',JSON.stringify({players:[{id:'legacy',name:'NO IMPORTAR'}],history:[],tournament:null}));""")
  mobile.route('**/*',lambda r:r.continue_() if r.request.url.startswith(url) else r.abort())
  # Explicit login gate and a simulated server authorization decision.
  mobile_mock=mock.replace("onAuthStateChanged:fn=>fn({uid:'fake',email:'demo@example.test'})","onAuthStateChanged:fn=>{window.testAuth=fn;fn(null)},signIn:async()=>window.testAuth({uid:'fake',email:'demo@example.test'}),signOut:async()=>window.testAuth(null)")
  mobile.route('**/firebase-cloud.js',lambda r:r.fulfill(content_type='text/javascript',body=mobile_mock))
  mobile.goto(url+'/admin.html',wait_until='domcontentloaded')
  mobile.wait_for_selector('#cloudLoginButton')
  assert mobile.locator('#cloudGate').is_visible()
  assert mobile.locator('#managerApp').evaluate('(el)=>el.inert')
  mobile.locator('#cloudEmail').fill('demo@example.test')
  mobile.locator('#cloudPassword').fill('test-password')
  mobile.locator('#cloudLoginButton').click()
  mobile.wait_for_function('cloudReady')
  assert mobile.evaluate("state.players.length")==16
  assert mobile.evaluate("!state.players.some(p=>p.id==='legacy')")
  assert mobile.locator('.manager-tabs').is_visible()
  assert mobile.locator('.manager-tabs [data-view=remote]').is_visible()
  mobile.locator('.manager-tabs [data-view=remote]').click()
  assert mobile.locator('#view-remote').is_visible()
  assert mobile.locator('#remoteShareBtn').is_visible()
  assert mobile.locator('[data-hdmi=open]').is_disabled()
  mobile.locator('.manager-tabs [data-view=settings]').click()
  mobile.locator('#managerAppearanceBtn').click()
  mobile.locator('#managerThemes [data-theme="3"]').click()
  assert mobile.evaluate('canchaAppearance.get()')==3
  assert mobile.evaluate('JSON.parse(localStorage.getItem("cancha-padel-manager-appearance"))')==3
  assert page.evaluate('canchaAppearance.get()')==0
  mobile.screenshot(path=str(shots/'web-manager-apariencia-rosa.png'))
  mobile.locator('#managerThemes [data-theme="0"]').click()
  mobile.locator('#appearanceClose').click()
  mobile.locator('.manager-tabs [data-view=remote]').click()

  # Open on Windows, pair automatically, then use the phone to send commands.
  page.set_viewport_size({'width':1440,'height':900})
  page.locator('#shareBoardBtn').click()
  page.locator('#openLocal').click()
  page.wait_for_function("window.testHDMIDoc?.session && document.getElementById('hdmiLinkBtn').textContent.includes('Deshabilitar')")
  page.locator('#closeBoardDialog').click()
  mobile.evaluate('(d)=>testHDMIReceive(d)',page.evaluate('testHDMIDoc'))
  mobile.wait_for_function("document.getElementById('hdmiConnection').textContent==='Pantalla conectada'")
  assert mobile.locator('#remoteThemes [data-theme="4"]').get_attribute('aria-pressed')=='true'
  mobile.screenshot(path=str(shots/'web-manager-remoto.png'))
  def command(action,value=None):
    previous=mobile.evaluate('testHDMIDoc.command.seq')
    if action=='speed':
      mobile.locator('#hdmiSpeed').evaluate('(el,v)=>{el.value=v;el.dispatchEvent(new Event("input"));el.dispatchEvent(new Event("change"))}',str(value))
    elif action=='theme':
      mobile.locator('#remoteThemes [data-theme="'+str(value)+'"]').click()
    else:mobile.locator('[data-hdmi="'+action+'"]').click()
    mobile.wait_for_function('n=>testHDMIDoc.command.seq>n',arg=previous)
    cmd=mobile.evaluate('testHDMIDoc')
    page.evaluate('(d)=>testHDMIReceive(d)',cmd)
    page.wait_for_function('n=>testHDMIDoc.ack.seq===n',arg=cmd['command']['seq'])
    result=page.evaluate('testHDMIDoc')
    assert result['ack']['ok'],result
    mobile.evaluate('(d)=>testHDMIReceive(d)',result)
    mobile.wait_for_function("document.getElementById('hdmiFeedback').textContent.includes('confirmado')")
    return result['state']
  assert command('speed',25)['speed']==25
  assert command('theme',3)['theme']==3
  assert mobile.locator('#remoteThemes [data-theme="3"]').get_attribute('aria-pressed')=='true'
  assert page.evaluate('hdmiRemote.preferences().theme')==3
  assert page.evaluate('canchaAppearance.get()')==0
  assert mobile.evaluate('canchaAppearance.get()')==0
  assert command('fullscreen')['fullscreen']==False
  assert command('fullscreen')['fullscreen']==True
  assert command('next')['page']==2
  assert command('close')['open']==False
  assert command('open')['open']==True
  assert page.evaluate('testNativeState.theme')==3
  # A disconnection leaves the local TV running, and disables mobile controls.
  mobile.evaluate('testHDMIReceive(null)')
  assert mobile.locator('[data-hdmi=fullscreen]').is_disabled()
  assert page.evaluate('testNativeState.open')==True
  mobile.locator('.manager-tabs [data-view=overview]').click()
  mobile.screenshot(path=str(shots/'web-manager-inicio.png'))
  mobile.locator('[data-action=new-tournament]:visible').first.click()
  mobile.locator('#tournamentModality').select_option('Mixto')
  mobile.locator('#tournamentName').fill('Torneo móvil')
  # Web Manager: create a player directly inside the tournament registration.
  mobile.locator('.quick-add-player summary').click()
  mobile.locator('#quickPlayerName').fill('  maRía  peÑa ')
  mobile.locator('#quickPlayerGender').select_option('F')
  mobile.locator('[data-action=quick-add-player]').click()
  assert mobile.evaluate("testSaved.players.some(p=>p.name==='MARÍA PEÑA')")
  assert any('MARÍA PEÑA' in t for t in mobile.locator('#draftPlayerA option').all_text_contents())

  for i in range(0,16,2):
    mobile.locator('#draftPlayerA').select_option('p'+str(i))
    mobile.locator('#draftPlayerB').select_option('p'+str(i+1))
    mobile.locator('[data-action=add-draft-pair]').click()
  mobile.locator('#newTournamentForm button[type=submit]').click()
  mobile.wait_for_selector('.match-card')
  mobile.screenshot(path=str(shots/'web-manager-zonas.png'))
  assert mobile.evaluate("testSaved.tournament.name")== 'Torneo móvil'
  mobile.locator('[data-manager-jump=fixtures]').first.click()
  mobile.wait_for_function("document.querySelector('.zone-fixtures').getBoundingClientRect().top < 200")
  mid=mobile.evaluate('allZoneMatches()[0].id')
  score=mobile.locator(f'[data-score-match="{mid}"][data-score-set="0"][data-score-side="a"]').first
  score.fill('6')
  # Incoming changes don't erase a score being typed.
  assert mobile.evaluate("testRemote({...state,players:[...state.players,{id:'new',name:'Otra persona'}]})")==False
  assert score.input_value()=='6'
  mobile.locator(f'[data-score-match="{mid}"][data-score-set="0"][data-score-side="b"]').first.fill('4')
  mobile.locator(f'[data-action=save-score][data-id="{mid}"]').first.click()
  assert mobile.evaluate("testSaved.tournament.zones[0].matches[0].status")=='completed'
  mobile.evaluate("window.dispatchEvent(new CustomEvent('cancha-cloud-status',{detail:{status:'conflict'}}))")
  assert mobile.locator('#syncConflictDialog').is_visible()
  assert mobile.locator('#conflictExport').is_visible()
  mobile.screenshot(path=str(shots/'web-manager-conflicto.png'))
  assert mobile.evaluate("document.documentElement.scrollWidth <= window.innerWidth+1")
  mobile.evaluate('canchaAppearance.set(5)')
  mobile.reload(wait_until='domcontentloaded')
  assert mobile.locator('html').get_attribute('data-manager-theme')=='ocean'
  assert mobile.evaluate('canchaAppearance.get()')==5
  assert not errors,errors
  print('Navegador: torneo completo, modal, TB, cuadro y podio OK')
  browser.close()
server.shutdown()
