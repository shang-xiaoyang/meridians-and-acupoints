#!/usr/bin/env bash
# 构建 Linux 桌面版 deb：web 资源 + PySide2/QtWebEngine 运行时 + Qt 外壳
# 用法：bash tools/build-deb.sh
# 产物：dist/meridians-acupoints_<版本>_<架构>.deb
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAME="meridians-acupoints"
ARCH="${ARCH:-amd64}"
VERSION="${VERSION:-$(sed -n 's/.*versionName[[:space:]]*"\([^"]*\)".*/\1/p' "$ROOT/app/android/app/build.gradle" 2>/dev/null | head -n1)}"
VERSION="${VERSION:-1.2}"

# PySide2（LGPL）运行时。首次构建从本机 venv 复制；也可用 RUNTIME=... 指定。
RUNTIME="${RUNTIME:-$ROOT/.build/pyside-runtime}"
if [ ! -d "$RUNTIME/PySide2" ]; then
  SITE="$ROOT/.build/pyside-venv/lib/python3.8/site-packages"
  if [ ! -d "$SITE/PySide2" ]; then
    echo "缺少 PySide2 运行时：$SITE/PySide2" >&2
    echo "请先安装：python3 -m venv --without-pip .build/pyside-venv && ... pip install PySide2==5.15.2.1" >&2
    exit 1
  fi
  echo "==> 准备 PySide2 运行时（首次较慢）"
  mkdir -p "$RUNTIME"
  cp -a "$SITE/PySide2" "$SITE/shiboken2" "$RUNTIME/"
  cp -a "$SITE"/PySide2-*.dist-info "$SITE"/shiboken2-*.dist-info "$RUNTIME/" 2>/dev/null || true
fi

BUILD="$ROOT/.build/deb/${NAME}_${VERSION}_${ARCH}"
APP="$BUILD/opt/$NAME"
WEB="$APP/app"

echo "==> 清理构建目录"
rm -rf "$BUILD"
mkdir -p "$APP" "$WEB" "$BUILD/DEBIAN" "$BUILD/usr/bin" \
  "$BUILD/usr/share/applications" "$BUILD/usr/share/icons/hicolor/scalable/apps" \
  "$BUILD/usr/share/icons/hicolor/256x256/apps" "$BUILD/usr/share/doc/$NAME"

echo "==> 复制 web 资源"
cp "$ROOT/index.html" "$ROOT/privacy.html" "$ROOT/ATTRIBUTIONS.md" "$ROOT/README.md" "$WEB/"
cp -a "$ROOT/css" "$ROOT/js" "$ROOT/data" "$WEB/"

echo "==> 复制 Qt 外壳与图标"
install -m 755 "$ROOT/linux/meridians_acupoints.py" "$APP/meridians_acupoints.py"
install -m 644 "$ROOT/linux/meridians-acupoints.svg" "$APP/icon.svg"
install -m 644 "$ROOT/linux/meridians-acupoints.png" "$APP/icon.png"
printf '%s\n' "$VERSION" > "$APP/version"

echo "==> 复制 PySide2 / QtWebEngine 运行时"
cp -a "$RUNTIME" "$APP/runtime"

# 裁剪：本应用不需要 QML 模块、QtLocation/Qt3D/多媒体插件与多余语言包。
# （已在本机实测：移除后 3D、WebGL、localStorage、中文界面均正常。）
QTDIR="$APP/runtime/PySide2/Qt"
rm -rf "$QTDIR/qml"
if [ -d "$QTDIR/translations" ]; then
  TRIM_TR="$QTDIR/translations.trim"
  mkdir -p "$TRIM_TR/qtwebengine_locales"
  for pak in en-US zh-CN zh-TW; do
    [ -f "$QTDIR/translations/qtwebengine_locales/$pak.pak" ] && \
      cp "$QTDIR/translations/qtwebengine_locales/$pak.pak" "$TRIM_TR/qtwebengine_locales/"
  done
  for qm in qtbase_zh_CN.qm qtbase_en.qm; do
    [ -f "$QTDIR/translations/$qm" ] && cp "$QTDIR/translations/$qm" "$TRIM_TR/"
  done
  rm -rf "$QTDIR/translations"
  mv "$TRIM_TR" "$QTDIR/translations"
fi
for plugin in geoservices virtualkeyboard assetimporters renderers sceneparsers \
  geometryloaders qmltooling canbus position sensors sensorgestures gamepads \
  texttospeech mediaservice playlistformats audio webview designer; do
  rm -rf "$QTDIR/plugins/$plugin"
done
find "$APP/runtime" -type d -name __pycache__ -prune -exec rm -rf {} + 2>/dev/null || true

echo "==> 启动器 / desktop / 图标"
cat > "$BUILD/usr/bin/meridians-acupoints" <<'LAUNCHER'
#!/bin/sh
set -eu
APP_DIR=/opt/meridians-acupoints
PYTHONPATH="$APP_DIR/runtime${PYTHONPATH:+:$PYTHONPATH}"
export PYTHONPATH
exec /usr/bin/python3 "$APP_DIR/meridians_acupoints.py" "$@"
LAUNCHER
chmod 755 "$BUILD/usr/bin/meridians-acupoints"

install -m 644 "$ROOT/linux/meridians-acupoints.desktop" \
  "$BUILD/usr/share/applications/meridians-acupoints.desktop"
install -m 644 "$ROOT/linux/meridians-acupoints.svg" \
  "$BUILD/usr/share/icons/hicolor/scalable/apps/meridians-acupoints.svg"
install -m 644 "$ROOT/linux/meridians-acupoints.png" \
  "$BUILD/usr/share/icons/hicolor/256x256/apps/meridians-acupoints.png"
if command -v convert >/dev/null 2>&1; then
  for size in 48 64 128; do
    mkdir -p "$BUILD/usr/share/icons/hicolor/${size}x${size}/apps"
    convert "$ROOT/linux/meridians-acupoints.png" -resize "${size}x${size}" \
      "$BUILD/usr/share/icons/hicolor/${size}x${size}/apps/meridians-acupoints.png"
  done
fi

install -m 644 "$ROOT/ATTRIBUTIONS.md" "$BUILD/usr/share/doc/$NAME/ATTRIBUTIONS.md"

# PySide2 / shiboken2 的 LGPL 等许可全文
SITE_DIR="$ROOT/.build/pyside-venv/lib/python3.8/site-packages"
mkdir -p "$BUILD/usr/share/doc/$NAME/licenses"
for dist in "$SITE_DIR"/PySide2-*.dist-info "$SITE_DIR"/shiboken2-*.dist-info; do
  [ -d "$dist" ] || continue
  cp "$dist"/LICENSE* "$BUILD/usr/share/doc/$NAME/licenses/" 2>/dev/null || true
done

cat > "$BUILD/usr/share/doc/$NAME/copyright" <<'COPYRIGHT'
经络穴位 Linux 桌面版
=====================

应用代码与界面文字：Copyright (c) 2026 项目作者，保留所有权利。
本包由项目源码在本机构建，用于本机安装。

随包分发的第三方组件：
- PySide2（LGPL-3.0）与 Qt 5.15（LGPL-3.0）：动态链接，源码与许可见
  https://www.qt.io/ 与 https://www.pyside.org/；系统通用许可文本见
  /usr/share/common-licenses/LGPL-3。
- Qt WebEngine（LGPL-3.0）内含 Chromium（BSD-3-Clause 等）。
- three.js r128（MIT）。
- 穴位坐标与经脉数据 Acu361（CC BY-SA 4.0）；人体网格 Z-Anatomy
  （CC BY-SA 4.0）；BodyParts3D（CC BY-SA 2.1 JP）。详见
  /opt/meridians-acupoints/app/ATTRIBUTIONS.md 与
  /opt/meridians-acupoints/app/data/acu361/LICENSE.txt。

许可全文与修改说明见应用内「设置 → 关于与来源 → 许可说明」。
COPYRIGHT

cat > "$BUILD/DEBIAN/postinst" <<'POSTINST'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
exit 0
POSTINST
chmod 755 "$BUILD/DEBIAN/postinst"

cat > "$BUILD/DEBIAN/postrm" <<'POSTRM'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
exit 0
POSTRM
chmod 755 "$BUILD/DEBIAN/postrm"

INSTALLED_SIZE="$(du -sk "$BUILD" | cut -f1)"
cat > "$BUILD/DEBIAN/control" <<CONTROL
Package: $NAME
Version: $VERSION
Section: graphics
Priority: optional
Architecture: $ARCH
Maintainer: xueweibiao <xueweibiao@localhost>
Installed-Size: $INSTALLED_SIZE
Depends: python3 (>= 3.8), python3 (<< 3.9), libc6 (>= 2.17), libstdc++6, libgcc-s1, libglib2.0-0, libdbus-1-3, libfontconfig1, libfreetype6, libpng16-16, libjpeg-turbo8, libnss3, libnspr4, libx11-6, libx11-xcb1, libxcb1, libxcb-icccm4, libxcb-image0, libxcb-keysyms1, libxcb-randr0, libxcb-render-util0, libxcb-shape0, libxcb-sync1, libxcb-xfixes0, libxcb-xinerama0, libxcb-xkb1, libxcb-dri3-0, libxkbcommon0, libxkbcommon-x11-0, libxcomposite1, libxdamage1, libxext6, libxfixes3, libxrandr2, libxrender1, libxtst6, libxi6, libxcursor1, libxss1, libsm6, libice6, libegl1, libgl1, libglx0, libgbm1, libdrm2, libxshmfence1, libasound2, libpulse0, libexpat1, zlib1g, libharfbuzz0b, libgraphite2-3
Recommends: fonts-noto-cjk
Description: 人体经络穴位 3D 解剖图谱
 361 经穴、十四经脉与真实解剖 3D 图谱，含 360° 旋转、部位聚焦、
 解剖分层、学习课程、五行/脉诊/经典/食疗知识与养生提醒。
 .
 本包内含 PySide2 / QtWebEngine 运行时，安装后从应用菜单启动。
CONTROL

echo "==> 打包 deb"
mkdir -p "$ROOT/dist"
OUT="$ROOT/dist/${NAME}_${VERSION}_${ARCH}.deb"
dpkg-deb --build --root-owner-group -Zxz -z6 "$BUILD" "$OUT"

echo
echo "完成：$OUT"
ls -lh "$OUT"