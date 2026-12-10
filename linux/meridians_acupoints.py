#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""经络穴位 · Linux 桌面版

用一个 Qt 窗口承载现有的 Web 应用：本地 127.0.0.1 临时 HTTP 服务提供
index.html / css / js / data，QWebEngineView（Chromium）负责渲染 3D 图谱。
学习进度、提醒设置等仍存在本机 WebEngine 的 localStorage 里。
"""

import argparse
import functools
import http.server
import os
import sys
import threading
from pathlib import Path

APP_ID = "meridians-acupoints"
APP_NAME = "经络穴位"
APP_TITLE = "经络穴位 · 3D 解剖图谱"
DEFAULT_VERSION = "1.2"

# 固定端口：localStorage 的 origin 含端口，端口一变，学习进度/设置/隐私同意
# 就会被浏览器当成另一个站点。固定端口后这些数据才能跨启动保留。
LOCAL_PORT = 17321

# ---------------------------------------------------------------- Qt 绑定
# 优先 PySide2（LGPL，随 deb 分发更省心）；开发机只有 PyQt5 时也能跑。
QT_API = None
try:
    from PySide2.QtCore import QSettings, QStandardPaths, Qt, QTimer, QUrl
    from PySide2.QtGui import QColor, QDesktopServices, QGuiApplication, QIcon, QKeySequence
    from PySide2.QtNetwork import QLocalServer, QLocalSocket
    from PySide2.QtWidgets import (
        QApplication,
        QLabel,
        QMainWindow,
        QMessageBox,
        QShortcut,
        QStackedWidget,
    )
    from PySide2.QtWebEngineWidgets import QWebEnginePage, QWebEngineProfile, QWebEngineView

    QT_API = "PySide2"
except ImportError:
    from PyQt5.QtCore import QSettings, QStandardPaths, Qt, QTimer, QUrl
    from PyQt5.QtGui import QColor, QDesktopServices, QGuiApplication, QIcon, QKeySequence
    from PyQt5.QtNetwork import QLocalServer, QLocalSocket
    from PyQt5.QtWidgets import (
        QApplication,
        QLabel,
        QMainWindow,
        QMessageBox,
        QShortcut,
        QStackedWidget,
    )
    from PyQt5.QtWebEngineWidgets import QWebEnginePage, QWebEngineProfile, QWebEngineView

    QT_API = "PyQt5"

DEBUG = False


def log(*args):
    print(*args, file=sys.stderr, flush=True)


def find_web_root():
    """安装后是 <app>/app；开发目录是仓库根目录。"""
    here = Path(__file__).resolve().parent
    for candidate in (here / "app", here.parent):
        if (candidate / "index.html").is_file():
            return candidate
    raise SystemExit("找不到 index.html：请把 web 资源放在程序目录的 app/ 下。")


def app_version():
    version_file = Path(__file__).resolve().parent / "version"
    try:
        text = version_file.read_text(encoding="utf-8").strip()
        if text:
            return text
    except OSError:
        pass
    return DEFAULT_VERSION


WEB_ROOT = find_web_root()
ICON_PATH = Path(__file__).resolve().parent / "icon.svg"


class LocalHandler(http.server.SimpleHTTPRequestHandler):
    """只服务本地静态文件，并统一补 UTF-8 与禁止缓存头。"""

    extensions_map = dict(http.server.SimpleHTTPRequestHandler.extensions_map)
    extensions_map.update(
        {
            ".glb": "model/gltf-binary",
            ".gltf": "model/gltf+json",
            ".json": "application/json",
            ".js": "text/javascript",
            ".svg": "image/svg+xml",
            ".wasm": "application/wasm",
        }
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(WEB_ROOT), **kwargs)

    def log_message(self, *args):
        if DEBUG:
            super().log_message(*args)

    def guess_type(self, path):
        mime = super().guess_type(path)
        if mime.startswith("text/") or mime in ("application/javascript", "application/json"):
            if "charset" not in mime:
                mime += "; charset=utf-8"
        return mime

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()


def start_local_server(port=LOCAL_PORT):
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), LocalHandler)
    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, name="xwb-http", daemon=True)
    thread.start()
    return server, server.server_address[1]


class WebPage(QWebEnginePage):
    def __init__(self, profile, parent, base_prefix):
        super().__init__(profile, parent)
        self.base_prefix = base_prefix

    def javaScriptConsoleMessage(self, level, message, line, source):
        if DEBUG:
            log("[web %s] %s (%s:%s)" % (level, message, source, line))
        elif str(level).lower().endswith("errorlevel") or "error" in str(level).lower():
            log("[web] %s (%s:%s)" % (message, source, line))

    def acceptNavigationRequest(self, url, nav_type, is_main_frame):
        # 站外链接交给系统浏览器，避免把唯一窗口导航走、回不来。
        if is_main_frame and nav_type == QWebEnginePage.NavigationTypeLinkClicked:
            target = url.toString()
            if not target.startswith(self.base_prefix) and url.scheme() in ("http", "https"):
                QDesktopServices.openUrl(url)
                return False
        return True

    def createWindow(self, window_type):
        # 应用内没有需要新开窗口的页面；target=_blank 一律不处理。
        return None


class MainWindow(QMainWindow):
    def __init__(self, url, profile, base_prefix):
        super().__init__()
        self.setWindowTitle(APP_TITLE)
        if ICON_PATH.is_file():
            self.setWindowIcon(QIcon(str(ICON_PATH)))
        self.resize(1280, 900)
        self.setMinimumSize(1024, 680)

        self.settings = QSettings(APP_ID, APP_ID)
        self._pre_fullscreen_state = None
        self._load_retries = 0
        self._server = None

        self.view = QWebEngineView(self)
        self.page = WebPage(profile, self.view, base_prefix)
        self.view.setPage(self.page)
        self.page.setBackgroundColor(QColor("#07101d"))
        self.page.windowCloseRequested.connect(self.close)
        self.page.fullScreenRequested.connect(self._on_fullscreen_request)
        self.page.loadFinished.connect(self._on_load_finished)
        if hasattr(self.page, "featurePermissionRequested"):
            self.page.featurePermissionRequested.connect(self._on_feature_permission)

        self.stack = QStackedWidget(self)
        self.splash = QLabel(APP_NAME + "\n正在加载 3D 图谱…", self)
        self.splash.setAlignment(Qt.AlignCenter)
        self.splash.setWordWrap(True)
        self.splash.setStyleSheet(
            "background:#07101d;color:#9fd8e8;font-size:20px;line-height:1.6;"
        )
        self.stack.addWidget(self.splash)
        self.stack.addWidget(self.view)
        self.setCentralWidget(self.stack)

        self._install_shortcuts()
        self._restore_geometry()
        self.view.load(QUrl(url))

    # ------------------------------------------------------------ 快捷键
    def _install_shortcuts(self):
        def add(key, callback):
            shortcut = QShortcut(QKeySequence(key), self)
            shortcut.activated.connect(callback)

        add("F11", self._toggle_fullscreen)
        add("Ctrl+Q", self.close)
        add("Ctrl+R", self.view.reload)
        add("F5", self.view.reload)
        add("Ctrl+Shift+R", self._reload_ignoring_cache)
        add("Ctrl+F", self._focus_search)
        add("Ctrl+0", lambda: self.view.setZoomFactor(1.0))
        add("Ctrl+=", lambda: self._zoom(0.1))
        add("Ctrl++", lambda: self._zoom(0.1))
        add("Ctrl+-", lambda: self._zoom(-0.1))

    def _toggle_fullscreen(self):
        if self.isFullScreen():
            self.showNormal()
        else:
            self.showFullScreen()

    def _reload_ignoring_cache(self):
        try:
            self.page.triggerAction(QWebEnginePage.ReloadAndBypassCache)
        except Exception:
            self.view.reload()

    def _focus_search(self):
        self.page.runJavaScript(
            "var s=document.getElementById('search');"
            "if(s){s.focus();s.select();s.scrollIntoView({block:'center'});}"
        )

    def _zoom(self, delta):
        factor = max(0.6, min(2.0, self.view.zoomFactor() + delta))
        self.view.setZoomFactor(factor)

    # ------------------------------------------------------------ 事件
    def _on_fullscreen_request(self, request):
        if request.toggleOn():
            self._pre_fullscreen_state = self.windowState()
            self.showFullScreen()
        else:
            if self._pre_fullscreen_state is not None and (
                self._pre_fullscreen_state & Qt.WindowMaximized
            ):
                self.showMaximized()
            else:
                self.showNormal()
            self._pre_fullscreen_state = None
        request.accept()

    def _on_feature_permission(self, origin, feature):
        # 本地页面申请通知等权限时直接允许；QtWebEngine 决定是否真正展示。
        try:
            self.page.setFeaturePermission(
                origin, feature, QWebEnginePage.PermissionGrantedByUser
            )
        except Exception:
            pass

    def _on_load_finished(self, ok):
        if ok:
            self.stack.setCurrentWidget(self.view)
            return
        if self._load_retries < 1:
            self._load_retries += 1
            QTimer.singleShot(1200, lambda: self.view.load(self.view.url()))
            return
        self.splash.setText(APP_NAME + "\n加载失败。\n请关闭后重试，或查看终端输出。")

    # ------------------------------------------------------------ 几何
    def _restore_geometry(self):
        geometry = self.settings.value("geometry")
        if geometry is not None:
            self.restoreGeometry(geometry)
        # 如果上次窗口在已拔掉的显示器上，回到主屏中央。
        screen = QGuiApplication.primaryScreen()
        if screen is not None:
            area = screen.availableGeometry()
            if not area.intersects(self.frameGeometry()):
                self.resize(min(1280, area.width() - 80), min(900, area.height() - 80))
                frame = self.frameGeometry()
                frame.moveCenter(area.center())
                self.move(frame.topLeft())

    def closeEvent(self, event):
        self.settings.setValue("geometry", self.saveGeometry())
        if self._server is not None:
            try:
                self._server.shutdown()
            except Exception:
                pass
            self._server = None
        super().closeEvent(event)


class SingleInstance:
    """第二次启动时把已有窗口叫到前面，避免开两个 3D 页面。"""

    KEY = "%s-%d" % (APP_ID, os.getuid())

    def __init__(self, on_activate):
        self.on_activate = on_activate
        self.server = None
        self.is_secondary = False
        socket = QLocalSocket()
        socket.connectToServer(self.KEY)
        if socket.waitForConnected(300):
            socket.write(b"activate")
            socket.flush()
            socket.waitForBytesWritten(300)
            self.is_secondary = True
            return
        QLocalServer.removeServer(self.KEY)
        self.server = QLocalServer()
        self.server.newConnection.connect(self._on_new_connection)
        self.server.listen(self.KEY)

    def _on_new_connection(self):
        conn = self.server.nextPendingConnection()
        if conn is not None:
            conn.deleteLater()
        if self.on_activate:
            self.on_activate()

    def close(self):
        if self.server is not None:
            self.server.close()
            QLocalServer.removeServer(self.KEY)
            self.server = None


def make_profile(app):
    data_dir = Path(QStandardPaths.writableLocation(QStandardPaths.AppDataLocation))
    cache_dir = Path(QStandardPaths.writableLocation(QStandardPaths.CacheLocation))
    data_dir.mkdir(parents=True, exist_ok=True)
    cache_dir.mkdir(parents=True, exist_ok=True)

    profile = QWebEngineProfile("meridians", app)
    profile.setPersistentStoragePath(str(data_dir / "storage"))
    profile.setCachePath(str(cache_dir / "cache"))
    profile.setPersistentCookiesPolicy(QWebEngineProfile.ForcePersistentCookies)
    profile.setHttpCacheType(QWebEngineProfile.DiskHttpCache)
    return profile


def main():
    global DEBUG

    parser = argparse.ArgumentParser(description=APP_TITLE)
    parser.add_argument("--debug", action="store_true", help="输出网页 console 与本地请求日志")
    parser.add_argument("--version", action="version", version="%(prog)s " + app_version())
    args, qt_args = parser.parse_known_args()
    DEBUG = args.debug
    log("[boot] version=%s qt=%s web=%s debug=%s" % (app_version(), QT_API, WEB_ROOT, DEBUG))

    # 不强制 AA_EnableHighDpiScaling：在 2560×1440 屏幕上会把窗口放大到
    # 2560×1360，QtWebEngine 5.15 的合成层会卡住（隐私弹窗不绘制）。
    # 让 Qt/桌面按系统设置决定缩放，窗口保持 1280×900 更稳定。
    QApplication.setAttribute(Qt.AA_ShareOpenGLContexts, True)

    app = QApplication([sys.argv[0]] + qt_args)
    app.setApplicationName(APP_ID)
    app.setApplicationDisplayName(APP_NAME)
    app.setOrganizationName("xueweibiao")
    app.setDesktopFileName(APP_ID)
    if ICON_PATH.is_file():
        app.setWindowIcon(QIcon(str(ICON_PATH)))

    holder = {}
    single = SingleInstance(lambda: activate(holder.get("win")))
    if single.is_secondary:
        return 0

    try:
        server, port = start_local_server()
    except OSError as exc:
        QMessageBox.critical(
            None,
            APP_NAME,
            "本地端口 %d 被占用，无法启动。\n\n"
            "请关闭占用该端口的程序后重试。\n\n%s" % (LOCAL_PORT, exc),
        )
        return 1
    base_prefix = "http://127.0.0.1:%d/" % port
    profile = make_profile(app)

    window = MainWindow(base_prefix + "index.html", profile, base_prefix)
    window._server = server
    holder["win"] = window
    window.show()

    if DEBUG:
        log("[boot] storage=%s cache=%s" % (profile.persistentStoragePath(), profile.cachePath()))
        window.page.loadFinished.connect(lambda ok: log("[load] finished ok=%s" % ok))
        if os.environ.get("XWB_AUTO_CONSENT") == "1":
            # 仅调试用：无头/自动化验证时自动点“同意并继续”。
            window.page.loadFinished.connect(
                lambda ok: ok and window.page.runJavaScript(
                    "var b=document.querySelector('[data-consent=\"agree\"]'); if(b)b.click();"
                )
            )

        def dump_state():
            js = (
                "JSON.stringify({ready:document.readyState,url:location.href,"
                "consent:(document.getElementById('privacy-consent')||{}).hidden,"
                "list:(document.getElementById('meridian-list')||{children:[]}).children.length,"
                "acu:!!window.__acu,points:window.ACU_POINTS?window.ACU_POINTS.length:-1,"
                "webgl:!!document.createElement('canvas').getContext('webgl')})"
            )
            window.page.runJavaScript(js, 0, lambda result: log("[state]", result))
            QTimer.singleShot(6000, dump_state)

        QTimer.singleShot(4000, dump_state)

    app.aboutToQuit.connect(single.close)
    code = app.exec_()
    single.close()
    return code


def activate(window):
    if window is None:
        return
    if window.isMinimized():
        window.showNormal()
    window.raise_()
    window.activateWindow()


if __name__ == "__main__":
    sys.exit(main())