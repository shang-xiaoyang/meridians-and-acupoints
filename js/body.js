/* =========================================================
   人体轮廓绘制（SVG）
   坐标系：viewBox 0 0 1000 1960
   头颅中心 (500,150) · 肩线 y≈300 · 腰 y≈746 · 髋 y≈900 · 足底 y≈1720
   ========================================================= */
window.buildBodyMarkup = function (view) {
  const uid = view;
  const isBack = view === 'b';

  /* 躯干（含腰部收束） */
  const TORSO = `M360 300
    C400 284 448 276 500 274
    C552 276 600 284 640 300
    C646 344 640 398 633 446
    C626 510 616 568 607 622
    C600 666 596 708 592 746
    C588 800 596 844 604 868
    C586 890 548 900 520 904
    L480 904
    C452 900 414 890 396 868
    C404 844 412 800 408 746
    C404 708 400 666 393 622
    C384 568 374 510 367 446
    C360 398 354 344 360 300 Z`;

  const NECK = `M474 220 L472 270 Q500 292 528 270 L526 220 Z`;

  const limbs = `
    <!-- 左臂 -->
    <path d="M362 324 C348 420 340 530 335 646 C331 752 327 830 323 880"
          fill="none" stroke="url(#skin-${uid})" stroke-width="53"
          stroke-linecap="round" stroke-linejoin="round"/>
    <!-- 右臂 -->
    <path d="M638 324 C652 420 660 530 665 646 C669 752 673 830 677 880"
          fill="none" stroke="url(#skin-${uid})" stroke-width="53"
          stroke-linecap="round" stroke-linejoin="round"/>

    <!-- 左大腿 / 小腿 -->
    <path d="M452 898 L449 1244" fill="none" stroke="url(#skin-${uid})" stroke-width="88" stroke-linecap="round"/>
    <path d="M449 1244 L446 1666" fill="none" stroke="url(#skin-${uid})" stroke-width="60" stroke-linecap="round"/>
    <!-- 右大腿 / 小腿 -->
    <path d="M548 898 L551 1244" fill="none" stroke="url(#skin-${uid})" stroke-width="88" stroke-linecap="round"/>
    <path d="M551 1244 L554 1666" fill="none" stroke="url(#skin-${uid})" stroke-width="60" stroke-linecap="round"/>
  `;

  const frontDetail = `
    <!-- 锁骨 -->
    <path d="M434 328 Q468 350 500 352 Q532 350 566 328"/>
    <!-- 胸大肌 -->
    <path d="M414 402 Q456 474 500 480 Q544 474 586 402"/>
    <path d="M424 514 Q462 562 500 566 Q538 562 576 514"/>
    <!-- 腹白线 -->
    <path d="M500 596 L500 736" opacity="0.45"/>
    <!-- 腹直肌分节 -->
    <path d="M462 632 H538 M460 672 H540 M462 712 H538" opacity="0.28"/>
    <!-- 脐 -->
    <circle cx="500" cy="752" r="4.5" fill="rgba(150,210,255,0.22)" stroke="rgba(150,210,255,0.4)" stroke-width="1.5"/>
    <!-- 髂嵴 -->
    <path d="M414 852 Q446 872 472 866" opacity="0.45"/>
    <path d="M586 852 Q554 872 528 866" opacity="0.45"/>
    <!-- 髌骨 -->
    <path d="M428 1240 Q449 1256 470 1240" opacity="0.4"/>
    <path d="M572 1240 Q551 1256 530 1240" opacity="0.4"/>
  `;

  const backDetail = `
    <!-- 脊柱 -->
    <path d="M500 296 L500 898" stroke-dasharray="2 10" opacity="0.85"/>
    <!-- 肩胛骨 -->
    <path d="M438 388 Q404 448 426 524 Q450 554 470 546" opacity="0.7"/>
    <path d="M562 388 Q596 448 574 524 Q550 554 530 546" opacity="0.7"/>
    <!-- 竖脊肌 -->
    <path d="M470 600 Q462 700 468 800" opacity="0.35"/>
    <path d="M530 600 Q538 700 532 800" opacity="0.35"/>
    <!-- 腰三角 -->
    <path d="M412 758 Q450 790 470 828" opacity="0.4"/>
    <path d="M588 758 Q550 790 530 828" opacity="0.4"/>
    <!-- 臀沟 -->
    <path d="M500 900 L500 928" opacity="0.55"/>
    <path d="M458 878 Q478 904 500 906 Q522 904 542 878" opacity="0.45"/>
    <!-- 腘窝 -->
    <path d="M430 1264 Q449 1280 468 1264" opacity="0.45"/>
    <path d="M570 1264 Q551 1280 532 1264" opacity="0.45"/>
  `;

  return `
  <defs>
    <linearGradient id="skin-${uid}" gradientUnits="userSpaceOnUse" x1="470" y1="40" x2="650" y2="1760">
      <stop offset="0"    stop-color="#3a628a"/>
      <stop offset="0.30" stop-color="#2a4c6b"/>
      <stop offset="0.62" stop-color="#1b3550"/>
      <stop offset="1"    stop-color="#0d2035"/>
    </linearGradient>

    <linearGradient id="skinEdge-${uid}" gradientUnits="userSpaceOnUse" x1="300" y1="0" x2="700" y2="0">
      <stop offset="0"   stop-color="#71c8ff" stop-opacity="0.85"/>
      <stop offset="0.5" stop-color="#b3e2ff" stop-opacity="0.28"/>
      <stop offset="1"   stop-color="#71c8ff" stop-opacity="0.85"/>
    </linearGradient>

    <radialGradient id="halo-${uid}" cx="0.5" cy="0.32" r="0.6">
      <stop offset="0"    stop-color="#2d7fc4" stop-opacity="0.26"/>
      <stop offset="0.55" stop-color="#1d5a92" stop-opacity="0.09"/>
      <stop offset="1"    stop-color="#0b1c30" stop-opacity="0"/>
    </radialGradient>

    <radialGradient id="chestLight-${uid}" cx="0.5" cy="0.28" r="0.5">
      <stop offset="0" stop-color="#c7eaff" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#c7eaff" stop-opacity="0"/>
    </radialGradient>

    <linearGradient id="shade-${uid}" gradientUnits="userSpaceOnUse" x1="360" y1="0" x2="640" y2="0">
      <stop offset="0"   stop-color="#000" stop-opacity="0"/>
      <stop offset="0.62" stop-color="#000" stop-opacity="0"/>
      <stop offset="1"   stop-color="#000" stop-opacity="0.35"/>
    </linearGradient>

    <filter id="soft-${uid}" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="24"/>
    </filter>

    <clipPath id="bodyClip-${uid}">
      <path d="${TORSO}"/>
      <ellipse cx="500" cy="150" rx="67" ry="88"/>
    </clipPath>
  </defs>

  <!-- 环境光晕 -->
  <ellipse cx="500" cy="760" rx="390" ry="700" fill="url(#halo-${uid})"/>

  <!-- 身体轮廓发光底 -->
  <g filter="url(#soft-${uid})" opacity="0.45" fill="#3f9fe0">
    <ellipse cx="500" cy="150" rx="67" ry="88"/>
    <path d="${TORSO}"/>
    <path d="M452 898 L449 1244" stroke="#3f9fe0" stroke-width="88" stroke-linecap="round" fill="none"/>
    <path d="M548 898 L551 1244" stroke="#3f9fe0" stroke-width="88" stroke-linecap="round" fill="none"/>
  </g>

  <!-- 四肢 -->
  ${limbs}

  <!-- 躯干 / 头 / 手 / 足 -->
  <g class="body-skin" fill="url(#skin-${uid})" stroke="url(#skinEdge-${uid})" stroke-width="1.5">
    <path d="${NECK}"/>
    <path d="${TORSO}"/>
    <ellipse cx="500" cy="150" rx="67" ry="88"/>
    <ellipse cx="433" cy="158" rx="8.5" ry="16"/>
    <ellipse cx="567" cy="158" rx="8.5" ry="16"/>
    <ellipse cx="322" cy="902" rx="16" ry="24" transform="rotate(-6 322 902)"/>
    <ellipse cx="678" cy="902" rx="16" ry="24" transform="rotate(6 678 902)"/>
    <path d="M418 1678 Q412 1708 424 1718 L470 1718 Q480 1706 472 1680 Z"/>
    <path d="M582 1678 Q588 1708 576 1718 L530 1718 Q520 1706 528 1680 Z"/>
  </g>

  <!-- 立体暗部 -->
  <g clip-path="url(#bodyClip-${uid})" pointer-events="none">
    <rect x="340" y="40" width="320" height="900" fill="url(#shade-${uid})"/>
  </g>

  <!-- 胸前高光 -->
  <ellipse cx="500" cy="460" rx="145" ry="175" fill="url(#chestLight-${uid})" pointer-events="none"/>

  <!-- 解剖参考线 -->
  <g class="body-detail" fill="none" stroke="rgba(150,215,255,0.19)" stroke-width="1.7" stroke-linecap="round" pointer-events="none">
    ${isBack ? backDetail : frontDetail}
  </g>
  `;
};