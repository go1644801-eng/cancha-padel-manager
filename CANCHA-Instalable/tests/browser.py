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
mock="window.canchaFirebase={isAdmin:async()=>true,loadState:async()=>("+json.dumps(remote)+"),replaceState:async()=>{},startSync:async()=>{},onAuthStateChanged:fn=>fn({uid:'fake',email:'demo@example.test'}),queueStateSync:()=>{},flushForUpdate:async()=>window.testSyncOK!==false, startBoard:()=>({listen:()=>{},close:()=>{},start:async()=>{}}),watchClub:(fn)=>{window.testClubListener=fn;fn(null);return ()=>{}},saveClub:async(value)=>{window.testClub=value;window.testClubListener(value)}};window.dispatchEvent(new Event('cancha-firebase-ready'));"
with sync_playwright() as p:
  browser=p.chromium.launch(headless=True,args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':1440,'height':900},service_workers='block')
  errors=[];page.on('pageerror',lambda e:(errors.append(str(e)),print('JS ERROR:',e,flush=True)));page.on('dialog',lambda d:d.accept())
  page.add_init_script('''window.canchaNative={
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
  assert not errors,errors
  print('Navegador: torneo completo, modal, TB, cuadro y podio OK')
  browser.close()
server.shutdown()
