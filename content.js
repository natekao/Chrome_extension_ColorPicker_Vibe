// Content script for color picking on web pages

(function() {
  // 防止重複注入
  if (window.colorPickerInjected) return;
  window.colorPickerInjected = true;

  let isPickingColor = false;
  let overlay = null;
  let magnifier = null;
  let colorInfo = null;

  // 建立覆蓋層和放大鏡
  function createUI() {
    // 覆蓋層
    overlay = document.createElement('div');
    overlay.id = 'color-picker-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      z-index: 2147483647;
      cursor: crosshair;
    `;

    // 放大鏡容器
    magnifier = document.createElement('div');
    magnifier.id = 'color-picker-magnifier';
    magnifier.style.cssText = `
      position: fixed;
      width: 120px;
      height: 120px;
      border-radius: 50%;
      border: 3px solid white;
      box-shadow: 0 4px 20px rgba(0,0,0,0.4);
      pointer-events: none;
      z-index: 2147483647;
      overflow: hidden;
      display: none;
      background: #fff;
    `;

    // 放大鏡中心十字
    const crosshair = document.createElement('div');
    crosshair.style.cssText = `
      position: absolute;
      top: 50%;
      left: 50%;
      width: 20px;
      height: 20px;
      transform: translate(-50%, -50%);
      border: 2px solid rgba(0,0,0,0.8);
      border-radius: 2px;
      box-shadow: 0 0 0 1px rgba(255,255,255,0.8);
      pointer-events: none;
    `;
    magnifier.appendChild(crosshair);

    // 顏色資訊顯示
    colorInfo = document.createElement('div');
    colorInfo.id = 'color-picker-info';
    colorInfo.style.cssText = `
      position: fixed;
      padding: 8px 12px;
      background: rgba(0,0,0,0.85);
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 12px;
      border-radius: 6px;
      pointer-events: none;
      z-index: 2147483647;
      display: none;
      white-space: nowrap;
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(magnifier);
    document.body.appendChild(colorInfo);
  }

  // 移除 UI
  function removeUI() {
    if (overlay) overlay.remove();
    if (magnifier) magnifier.remove();
    if (colorInfo) colorInfo.remove();
    overlay = null;
    magnifier = null;
    colorInfo = null;
  }

  // 取得指定位置的顏色
  function getColorAtPosition(x, y) {
    // 暫時隱藏我們的 UI
    if (overlay) overlay.style.display = 'none';
    if (magnifier) magnifier.style.display = 'none';
    if (colorInfo) colorInfo.style.display = 'none';

    const element = document.elementFromPoint(x, y);
    let color = '#FFFFFF';

    if (element) {
      const computedStyle = window.getComputedStyle(element);
      const bgColor = computedStyle.backgroundColor;

      if (bgColor && bgColor !== 'transparent' && bgColor !== 'rgba(0, 0, 0, 0)') {
        color = rgbStringToHex(bgColor);
      } else {
        // 嘗試取得父元素的背景色
        let parent = element.parentElement;
        while (parent) {
          const parentStyle = window.getComputedStyle(parent);
          const parentBg = parentStyle.backgroundColor;
          if (parentBg && parentBg !== 'transparent' && parentBg !== 'rgba(0, 0, 0, 0)') {
            color = rgbStringToHex(parentBg);
            break;
          }
          parent = parent.parentElement;
        }
      }

      // 也檢查文字顏色
      const textColor = computedStyle.color;
      if (textColor) {
        // 可以用來顯示額外資訊
      }
    }

    // 恢復顯示 UI
    if (overlay) overlay.style.display = 'block';
    if (magnifier) magnifier.style.display = 'block';
    if (colorInfo) colorInfo.style.display = 'block';

    return color;
  }

  // RGB 字串轉 HEX
  function rgbStringToHex(rgbString) {
    const match = rgbString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
      const r = parseInt(match[1]);
      const g = parseInt(match[2]);
      const b = parseInt(match[3]);
      return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
      }).join('').toUpperCase();
    }
    return '#FFFFFF';
  }

  // 更新放大鏡和顏色資訊
  function updateMagnifier(e) {
    const x = e.clientX;
    const y = e.clientY;
    const color = getColorAtPosition(x, y);

    // 更新放大鏡位置
    let magX = x + 20;
    let magY = y - 140;

    // 確保不超出視窗
    if (magX + 120 > window.innerWidth) magX = x - 140;
    if (magY < 10) magY = y + 20;

    magnifier.style.left = magX + 'px';
    magnifier.style.top = magY + 'px';
    magnifier.style.display = 'block';
    magnifier.style.backgroundColor = color;

    // 更新顏色資訊
    colorInfo.innerHTML = `<strong>${color}</strong>`;
    colorInfo.style.left = (magX + 130) + 'px';
    colorInfo.style.top = (magY + 50) + 'px';

    // 確保不超出視窗
    if (parseInt(colorInfo.style.left) + 100 > window.innerWidth) {
      colorInfo.style.left = (magX - 80) + 'px';
    }

    colorInfo.style.display = 'block';
    colorInfo.style.borderLeft = `4px solid ${color}`;

    return color;
  }

  // 滑鼠移動事件
  function handleMouseMove(e) {
    if (!isPickingColor) return;
    updateMagnifier(e);
  }

  // 點擊事件
  function handleClick(e) {
    if (!isPickingColor) return;

    e.preventDefault();
    e.stopPropagation();

    const color = getColorAtPosition(e.clientX, e.clientY);

    // 發送顏色給 popup
    chrome.runtime.sendMessage({ action: 'colorPicked', color: color });

    stopPicking();
  }

  // 按鍵事件（ESC 取消）
  function handleKeyDown(e) {
    if (e.key === 'Escape') {
      stopPicking();
    }
  }

  // 開始吸取顏色
  function startPicking() {
    if (isPickingColor) return;

    isPickingColor = true;
    createUI();

    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('click', handleClick, true);
    document.addEventListener('keydown', handleKeyDown, true);
  }

  // 停止吸取顏色
  function stopPicking() {
    isPickingColor = false;

    document.removeEventListener('mousemove', handleMouseMove, true);
    document.removeEventListener('click', handleClick, true);
    document.removeEventListener('keydown', handleKeyDown, true);

    removeUI();
    window.colorPickerInjected = false;
  }

  // 監聽來自 popup 的訊息
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'startPicking') {
      startPicking();
    }
  });

  // 如果直接注入，自動開始
  startPicking();
})();
