// main.js - Electron主进程
const { app, BrowserWindow } = require('electron');
const path = require('path');

let mainWindow;
const appIconPath = path.join(__dirname, 'src', 'assets', 'icons', 'app-icon.ico');

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    icon: appIconPath,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    },
    title: 'KRF-企业文件管理系统'
  });

  // 隐藏默认菜单栏
  mainWindow.setMenu(null);

  // 加载登录页面
  mainWindow.loadFile('src/pages/login.html');

  // 开发模式下打开开发者工具
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
