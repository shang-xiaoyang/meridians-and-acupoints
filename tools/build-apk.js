/* 构建 Android APK：同步 web 资源 → cap copy → Gradle 打包
 * 用法：node tools/build-apk.js [debug|release]
 * 依赖（已在本机 .tools 下）：JDK 17、Android SDK、Gradle 8.2.1
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const mode = process.argv[2] === 'release' ? 'release' : 'debug';
const root = path.resolve(__dirname, '..');
const appDir = path.join(root, 'app');
const androidDir = path.join(appDir, 'android');
const tools = path.join(root, '.tools');
const isWin = process.platform === 'win32';

// 优先用环境变量，其次自动找 .tools 下的 JDK 17
const jdkName = fs.existsSync(tools)
  ? fs.readdirSync(tools).find(n => /^jdk-17/i.test(n) && fs.existsSync(path.join(tools, n, 'bin', isWin ? 'java.exe' : 'java')))
  : null;
const jdkHome = process.env.JAVA_HOME || (jdkName ? path.join(tools, jdkName) : '');
const sdkHome = process.env.ANDROID_HOME || path.join(tools, 'android-sdk');
const env = Object.assign({}, process.env, {
  ANDROID_HOME: sdkHome,
  ANDROID_SDK_ROOT: sdkHome,
  PATH: (jdkHome ? path.join(jdkHome, 'bin') + path.delimiter : '') + process.env.PATH,
});
if (jdkHome) env.JAVA_HOME = jdkHome;

function run(cmd, args, cwd) {
  // 日志里屏蔽签名口令（apksigner 的 pass:xxx 参数），避免终端/CI 日志泄漏
  const shown = [cmd].concat(args.map(a => (/^(pass:|--ks-pass|--key-pass)/.test(String(a)) ? String(a).replace(/pass:.*/, 'pass:***') : a)));
  console.log('> ' + shown.join(' '));
  // Windows 上 .bat/.cmd 不能被 spawnSync 直接执行（EINVAL），需经 shell 启动
  const r = spawnSync(cmd, args, {
    cwd, env, stdio: 'inherit',
    shell: /\.(bat|cmd)$/i.test(cmd),
  });
  if (r.error) {
    console.error(r.error.message);
    process.exit(1);
  }
  if (r.status !== 0) process.exit(r.status || 1);
}

const capCli = path.join(appDir, 'node_modules', '@capacitor', 'cli', 'bin', 'capacitor');
const gradleHome = process.env.GRADLE_HOME || path.join(tools, 'gradle-8.2.1', 'gradle-8.2.1');
const gradle = path.join(gradleHome, 'bin', isWin ? 'gradle.bat' : 'gradle');
const buildTools = path.join(sdkHome, 'build-tools', '34.0.0');
const zipalign = path.join(buildTools, isWin ? 'zipalign.exe' : 'zipalign');
const apksigner = path.join(buildTools, isWin ? 'apksigner.bat' : 'apksigner');
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });

// 产物名带版本号：meridians-acupoints-v<versionName>.apk；版本以 build.gradle 的 versionName 为准
const gradleText = fs.existsSync(path.join(androidDir, 'app', 'build.gradle'))
  ? fs.readFileSync(path.join(androidDir, 'app', 'build.gradle'), 'utf8') : '';
const appVersion = (gradleText.match(/versionName\s+"([^"]+)"/) || [])[1] || '1.0';
const apkName = 'meridians-acupoints-v' + appVersion + '.apk';

/* 签名口令不写进仓库：优先读环境变量 XWB_KS_PASS，其次读本机 app/android/keystore.properties（已 gitignore） */
function keystoreConfig() {
  const propsPath = path.join(androidDir, 'keystore.properties');
  const conf = { storeFile: 'xueweibiao-release.jks', keyAlias: 'xueweibiao', storePassword: '', keyPassword: '' };
  if (fs.existsSync(propsPath)) {
    fs.readFileSync(propsPath, 'utf8').split(/\r?\n/).forEach(line => {
      const m = line.match(/^\s*([\w.]+)\s*=\s*(.*)\s*$/);
      if (!m) return;
      if (m[1] === 'storeFile') conf.storeFile = m[2];
      else if (m[1] === 'keyAlias') conf.keyAlias = m[2];
      else if (m[1] === 'storePassword') conf.storePassword = m[2];
      else if (m[1] === 'keyPassword') conf.keyPassword = m[2];
    });
  }
  if (process.env.XWB_KS_PASS) { conf.storePassword = process.env.XWB_KS_PASS; conf.keyPassword = process.env.XWB_KS_PASS; }
  if (!conf.storePassword) {
    console.error('缺少签名口令：请设置环境变量 XWB_KS_PASS，或在 app/android/keystore.properties 里配置（该文件不进仓库）。');
    process.exit(1);
  }
  return conf;
}

run(process.execPath, [path.join(appDir, 'sync-web.js')], appDir);
run(process.execPath, [capCli, 'sync', 'android'], appDir);
run(gradle, ['assemble' + (mode === 'release' ? 'Release' : 'Debug'), '--console=plain'], androidDir);

if (mode === 'release') {
  // 未签名产物 → zipalign → 用 app/android/xueweibiao-release.jks 签名
  const ks = keystoreConfig();
  const unsigned = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk');
  const out = path.join(distDir, apkName);
  run(zipalign, ['-p', '-f', '4', unsigned, out], root);
  run(apksigner, [
    'sign',
    '--ks', path.join(androidDir, ks.storeFile),
    '--ks-pass', 'pass:' + ks.storePassword,
    '--key-pass', 'pass:' + ks.keyPassword,
    '--ks-key-alias', ks.keyAlias,
    '--out', out, out,
  ], root);
  run(apksigner, ['verify', out], root);
  console.log('\nAPK: ' + out);
} else {
  const apk = path.join(androidDir, 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  const out = path.join(distDir, apkName.replace('.apk','-debug.apk'));
  fs.copyFileSync(apk, out);
  console.log('\nAPK: ' + out);
}

