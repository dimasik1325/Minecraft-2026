// Оболочка для Windows. ISK_SMOKE=папка — автопроверка: игра сама создаёт мир, делает снимки и выходит.
const { app, BrowserWindow, Menu } = require('electron');
const path = require('node:path'), fs = require('node:fs');
const smoke = process.env.ISK_SMOKE;
Menu.setApplicationMenu(null);
app.commandLine.appendSwitch('force_high_performance_gpu');
if (smoke) { app.commandLine.appendSwitch('enable-unsafe-swiftshader'); app.setPath('userData', path.join(smoke, 'profile')); }
if (!app.requestSingleInstanceLock()) app.quit();
let win;
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  win = new BrowserWindow({ width: 1280, height: 760, minWidth: 900, minHeight: 600, show: false, backgroundColor: '#120d24', title: 'Искроземье', icon: path.join(__dirname, '../assets/icon.png'), webPreferences: { contextIsolation: true, nodeIntegration: false, backgroundThrottling: !smoke } });
  if (!smoke) win.maximize(); win.show();
  win.loadFile(path.join(__dirname, '../dist/index.html'));
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } if (i.type === 'keyDown' && i.key === 'F12' && i.control) win.webContents.openDevTools({ mode: 'detach' }); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  let done = false;
  win.on('close', e => { if (done) return; e.preventDefault(); const end = () => { if (!done) { done = true; win.destroy(); } }; setTimeout(end, 2500); win.webContents.executeJavaScript('Promise.resolve(window.__save && window.__save()).then(() => 1)').then(end, end); });
  if (smoke) runSmoke().catch(e => { fs.writeFileSync(path.join(smoke, 'error.txt'), String(e.stack || e)); done = true; app.exit(1); });
});
app.on('window-all-closed', () => app.quit());
async function runSmoke() {
  const js = c => win.webContents.executeJavaScript(c), wait = ms => new Promise(r => setTimeout(r, ms)), shot = async n => fs.writeFileSync(path.join(smoke, n), (await win.webContents.capturePage()).toPNG()), log = [];
  win.webContents.on('console-message', d => log.push(d.message)); if (win.webContents.isLoading()) await new Promise(r => win.webContents.once('did-finish-load', r)); await wait(1500); await shot('menu.png');
  await js(`window.__app.play({id:'smoke',name:'smoke',seed:7,mode:'survival',played:Date.now(),day:1}); 1`);
  for (let i = 0; i < 120; i++) { await wait(1000); if (await js(`window.__app.game?.state==='play'||window.__app.game?.state==='pause'`)) break; if (i === 119) throw new Error('мир не загрузился: ' + log.join('\n')); }
  await js(`window.__app.game.state==='pause'&&window.__app.game.resume(); 1`); await wait(8000); await shot('game.png');
  const st = await js(`(async()=>{const g=window.__app.game;await g.save();return JSON.stringify({state:g.state,chunks:g.world.chunks.size,meshes:g.world.group.children.length,y:g.player.pos.y,hp:g.player.hp})})()`);
  fs.writeFileSync(path.join(smoke, 'result.json'), st); fs.writeFileSync(path.join(smoke, 'console.txt'), log.join('\n')); if (JSON.parse(st).meshes < 20) throw new Error('мало геометрии: ' + st); app.exit(0);
}
