# iOS 打包与上架

> 最后更新：2026-12-12。当前开发机是 Windows，**无法在本机编译 `.ipa`**；本文记录已做好的工程准备、出包路线和上架门槛。

## 一、结论先说

| 问题 | 答案 |
|---|---|
| Windows 上能编译 `.ipa` 吗 | **不能**。Xcode 只有 macOS 版，`xcodebuild`/`codesign` 都没有 Windows 版本 |
| Windows 上能做什么 | 生成并维护 Xcode 工程（`app/ios/`）、改 iOS 专属代码、图标/启动图、配置、CI 脚本 |
| 没有苹果账号能出包吗 | 能出**未签名** `.ipa`（借云端 macOS），但装不到任何设备 |
| 没有 iPhone 能验证吗 | 只能验证到「模拟器能跑起来 + 截图」；真机通知、刘海适配、性能必须真机 |
| 上架要什么 | Apple Developer Program（$99/年，中国区约 ¥688/年）+ App Store Connect + 中国区 APP 备案 |

## 二、已经完成的 iOS 适配

工程：`app/ios/`（Capacitor 6 + Xcode 工程，bundle id `com.xueweibiao.atlas`，iPhone only）。

- `app/package.json` 增加 `@capacitor/ios@6.2.0`，新增 `npm run sync:ios` / `open:ios`。
- `app/capacitor.config.json` 增加 iOS 段（背景色 `#f7f2e7`、`contentInset: never`）。
- **通知排程**：iOS 系统每个 App 只保留最近 **64 条**待发本地通知，超出直接丢弃。原逻辑一天最多 9 条 × 14 天 + 26 节气 + 90 学习 ≈ 242 条，在 iOS 上会大面积失效。现已改为：
  - 时辰提醒：9 条「每天固定时刻」重复通知（正文只跟整点有关，不随日期变），只占 9 条额度；
  - 节气：26 条一次性通知；
  - 每日一课：用剩余额度（约 25 天）一次性排程，打开 App / 回到前台 / 点通知后自动续排。
  - iOS 不回 `sound` 就是静音，非静音模式已显式传 `sound: 'default'`；Android 行为未改。
- **刘海/灵动岛**：iOS 没有 MainActivity 注入 `--app-*`，已用 `env(safe-area-inset-*)` 实测并写入同一套 CSS 变量（`measureSafeAreaInsets`），横竖屏切换会重测。Android 仍以原生注入值为准。
- **精确提醒**：Android 12+ 的「闹钟和提醒」设置行只在 Android 显示；iOS 无需该授权。
- **点通知跳转**：iOS 通知对象没有 `channelId`，已用排程 id 段兜底识别「每日一课」。
- 图标：`AppIcon-512@2x.png` 已换成品牌图并去掉 alpha 通道（App Store 拒绝带 alpha 的图标）。
- 启动图：按 Android 风格重绘（深底 + 图标 + 名称），替换 Capacitor 默认图。
- `Info.plist`：开发区域 `zh_CN`、本地化 `zh-Hans/en`、`ITSAppUsesNonExemptEncryption = false`。
- 版本号：`MARKETING_VERSION = 1.9`、`CURRENT_PROJECT_VERSION = 10`，与 `app/android/app/build.gradle`（versionName 1.9 / versionCode 10）保持一致，发版时三处一起改。
- `privacy.html`：补充 iOS 包名、iOS 权限与 iCloud 备份说明。

## 三、出包路线

### 路线 A：云端 macOS（推荐，不需要买 Mac）

`.github/workflows/ios.yml` 已写好，做两件事：

1. **未签名 IPA**：`xcodebuild archive`（关闭签名）→ 打包成 `xueweibiao-unsigned.ipa` 作为 artifact。
2. **模拟器验证**（手动触发时）：编译模拟器版本 → 启动 iPhone 模拟器 → 安装运行 → 截图 artifact。

使用前提：

- 仓库镜像到 GitHub（当前 origin 是 Gitee）。公共仓库的 macOS 分钟免费；私有仓库按 10 倍抵扣免费额度。
- 在 GitHub Actions 页面手动 Run workflow 即可。首次运行可能因 runner 的 Xcode/模拟器名称差异需要微调；这份工作流**尚未在真实 runner 上跑过**。

其他云 Mac：Codemagic（每月 500 分钟免费）、Bitrise、MacinCloud（按小时租）。操作等价：`npm ci` → `node app/sync-web.js` → `npx cap sync ios` → `pod install` → `xcodebuild`。

### 路线 B：借一台 Mac

```bash
cd app
npm ci
node sync-web.js
npx cap sync ios
npx cap open ios      # 打开 Xcode
```

在 Xcode 里选真机或模拟器运行；出包用 Product → Archive。第一次需要登录 Apple ID 配置签名。

## 四、没有 iPhone 时能验证到什么

| 验证项 | 模拟器 | 真机 |
|---|---|---|
| 页面能否启动、3D 能否渲染 | ✅ | ✅ |
| 刘海/安全区布局 | ✅（可选 iPhone 16 Pro 模拟器） | ✅ |
| 通知权限弹窗、通知内容 | ⚠️ 能弹，但通知中心行为与真机不同 | ✅ |
| 锁屏/后台定时是否准时 | ❌ | ✅ |
| 性能、发热、内存 | ❌（模拟器偏快/偏慢都常见） | ✅ |
| 截图用于 App Store | ✅（6.9"/6.5" 可出） | 也可以 |

模拟器截图注意：首次启动会停在隐私同意页，这是预期行为；要截首页需在模拟器里手动点一次「同意」。

## 五、装到 iPhone 的三种方式

| 方式 | 账号 | 成本 | 有效期 | 说明 |
|---|---|---|---|---|
| 免费签名（Sideloadly / AltStore） | 普通 Apple ID | 免费 | 7 天，需重签 | Windows 可用；需要一台 iPhone 和已经编译好的 `.ipa` |
| Ad Hoc | 付费开发者账号 | $99/年 | 1 年 | 需登记设备 UDID，最多 100 台 |
| TestFlight | 付费开发者账号 | $99/年 | 90 天/构建 | 需要 iPhone 安装 TestFlight；适合内测 |

三种方式都绕不开「先有一个签名后的 `.ipa`」和「一台 iPhone」。没有设备时，`.ipa` 本身没有使用价值，建议先不折腾签名。

## 六、上架 App Store 的门槛

1. **Apple Developer Program**：$99/年，个人开发者需身份证实名；建议用与安卓同一开发者主体，方便备案和品牌一致。
2. **App Store Connect**：新建 App、填名称（循经识穴）、副标题、分类（教育/健康健美）、隐私政策 URL（`privacy.html` 已可部署）、支持 URL。
3. **截图**：iPhone 6.9"（必填）、6.5"（可选）；用模拟器出图即可。iPad 截图不需要——工程已设为 iPhone only（`TARGETED_DEVICE_FAMILY = 1`）。
4. **App 隐私（Nutrition Label）**：全部选「不收集」，与隐私政策一致。
5. **中国区 APP 备案**：工信部要求，未备案应用会被下架；备案主体需先有 ICP 备案。当前项目仍缺这一项（见 `docs/上架材料-包名签名与资质.md`）。
6. **审核风险**：
   - Guideline 4.2「功能过于简单」：纯 WebView 套壳容易被拒。本应用有离线 3D、原生本地通知、课程与小测，审核备注里要写清这些原生能力，并说明内容离线可用。
   - 健康/中医内容：需在描述与首屏明确「仅供学习参考，不构成诊疗建议」，应用内已有免责声明。
   - 通知权限：首次启动不申请、只在用户主动开提醒时申请，符合审核预期。
7. **出口合规**：`ITSAppUsesNonExemptEncryption = false` 已写入，上传时不再询问加密问题。

## 七、发版时别忘

- 版本号三处同步：`app/android/app/build.gradle`（versionCode/versionName）、`js/app-shell.js` 的 `APP_VERSION`、`app/ios/.../project.pbxproj` 的 `CURRENT_PROJECT_VERSION`/`MARKETING_VERSION`。
- 改完网页资源要重新 `node app/sync-web.js`，再 `npx cap sync ios`；`app/ios/App/App/public` 是生成目录，已被 gitignore。
- 通知条数上限：iOS 端任何新增提醒类型都要先算进 64 条预算，改完在设置页看「已排程」条数是否 ≤ 60。
- iOS 的 `xcodebuild` 对 Ruby/CocoaPods 版本敏感；云端构建日志里 CocoaPods 报错时，先 `pod repo update` 再试。