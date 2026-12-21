# tools/ 目录说明

本目录是开发与构建脚本，**不参与网页/APP 运行时**（运行时只加载 `index.html` 引用的 `js/`、`css/`、`data/`、`assets/`）。

## 仍在使用的脚本（构建 / 校验 / 部署）

| 脚本 | 用途 |
|---|---|
| `serve.js` | 零依赖本地静态服务器（`npm start`、`start.bat`） |
| `validate.js` | 数据完整性校验（`npm run validate`） |
| `build-apk.js` / `build-deb.sh` | 打包 Android APK / Linux deb |
| `sync-dist.js` / `check-dist.js` | 同步发布目录到 `dist/` 并校验 |
| `check-almanac.js` `check-course.js` `check-ex2.js` `check-kaixue.js` `check-special.js` `check-wuxing.js` | 各知识模块数据与算法校验（README 有引用） |
| `audit-meridians.js` | 经线审计：折点贴穴误差、点序、分支结构 |
| `inspect-glb.js` | GLB 模型检查 |
| `make-brand-assets.py` | 生成品牌图标（favicon / 启动图 / 印章） |
| `verify-live.js` | 线上版本校验 |
| `deploy/` | Linux 部署脚本、nginx 配置与说明 |

## 一次性历史脚本（皮肤 / 经线修复记录，保留作溯源）

其余约 110 个 `*.py` / `*.js`（`repair-*.py`、`diagnose-*.py`、`restore-*.py`、`cap-holes*.py`、`soften-*.py`、`relift-meridians.py`、`geo-path.js` 等）是制作 `data/acu361/skin.glb` 与 `meridians.json` 时用过的一次性修复/诊断脚本，当前构建与运行都不依赖它们。

保留原因：`skin.glb` 经过多次网格修补，这些脚本记录了修改过程，便于按 CC BY-SA 4.0 要求「标明修改」并复现；`restore-face-normals.py` 是这批脚本共用的 GLB 读写底层。

`tools/_*` 是中间产物（快照、探针输出），已在 `.gitignore` 中忽略，不入库。
