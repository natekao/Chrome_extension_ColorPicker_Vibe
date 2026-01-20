// 狀態
let currentHue = 217;
let currentSaturation = 70;
let currentLightness = 50;

// DOM 元素
let hueSlider, hueHandle, saturationPicker, saturationHandle;
let hexValue, rValue, gValue, bValue, hslValue;
let currentColorDisplay, currentHexDisplay, palettePreviewColor;

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  // 獲取 DOM 元素
  hueSlider = document.getElementById('hueSlider');
  hueHandle = document.getElementById('hueHandle');
  saturationPicker = document.getElementById('saturationPicker');
  saturationHandle = document.getElementById('saturationHandle');
  hexValue = document.getElementById('hexValue');
  rValue = document.getElementById('rValue');
  gValue = document.getElementById('gValue');
  bValue = document.getElementById('bValue');
  hslValue = document.getElementById('hslValue');
  currentColorDisplay = document.getElementById('currentColorDisplay');
  currentHexDisplay = document.getElementById('currentHexDisplay');
  palettePreviewColor = document.getElementById('palettePreviewColor');

  // 初始化顏色
  updateColorFromHSL();

  // 設置事件監聽器
  setupHueSlider();
  setupSaturationPicker();
  setupRGBInputs();
  setupCopyButtons();
  setupPaletteButtons();
  setupPickColorButton();
});

// 設置色相滑桿
function setupHueSlider() {
  let isDragging = false;

  function updateHue(e) {
    const rect = hueSlider.getBoundingClientRect();
    let x = e.clientX - rect.left;
    x = Math.max(0, Math.min(x, rect.width));
    const percentage = x / rect.width;
    currentHue = Math.round(percentage * 360);
    hueHandle.style.left = `${percentage * 100}%`;
    updateColorFromHSL();
  }

  hueSlider.addEventListener('mousedown', (e) => {
    isDragging = true;
    updateHue(e);
  });

  document.addEventListener('mousemove', (e) => {
    if (isDragging) updateHue(e);
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
  });
}

// 設置飽和度/亮度選擇器
function setupSaturationPicker() {
  let isDragging = false;

  function updateSaturationBrightness(e) {
    const rect = saturationPicker.getBoundingClientRect();
    let x = e.clientX - rect.left;
    let y = e.clientY - rect.top;
    x = Math.max(0, Math.min(x, rect.width));
    y = Math.max(0, Math.min(y, rect.height));

    const satPercentage = x / rect.width;
    const brightPercentage = 1 - (y / rect.height);

    currentSaturation = Math.round(satPercentage * 100);
    currentLightness = Math.round(brightPercentage * 50 + (1 - satPercentage) * 50 * brightPercentage);

    saturationHandle.style.left = `${satPercentage * 100}%`;
    saturationHandle.style.top = `${(1 - brightPercentage) * 100}%`;

    updateColorFromHSL();
  }

  saturationPicker.addEventListener('mousedown', (e) => {
    isDragging = true;
    updateSaturationBrightness(e);
  });

  document.addEventListener('mousemove', (e) => {
    if (isDragging) updateSaturationBrightness(e);
  });

  document.addEventListener('mouseup', () => {
    isDragging = false;
  });
}

// 設置 RGB 輸入
function setupRGBInputs() {
  [rValue, gValue, bValue].forEach(input => {
    input.addEventListener('change', () => {
      const r = parseInt(rValue.value) || 0;
      const g = parseInt(gValue.value) || 0;
      const b = parseInt(bValue.value) || 0;
      updateColorFromRGB(r, g, b);
    });
  });
}

// 設置複製按鈕
function setupCopyButtons() {
  document.querySelectorAll('.copy-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      let value;

      if (targetId === 'hexValue') {
        value = hexValue.textContent;
      } else if (targetId === 'rgbValue') {
        value = `rgb(${rValue.value}, ${gValue.value}, ${bValue.value})`;
      } else if (targetId === 'hslValue') {
        value = `hsl(${hslValue.textContent})`;
      }

      copyToClipboard(value);
    });
  });
}

// 設置調色盤按鈕
function setupPaletteButtons() {
  document.getElementById('monochromaticBtn').addEventListener('click', () => {
    generatePalette('monochromatic');
  });

  document.getElementById('complementaryBtn').addEventListener('click', () => {
    generatePalette('complementary');
  });
}

// 設置吸取顏色按鈕
function setupPickColorButton() {
  document.getElementById('pickColor').addEventListener('click', async () => {
    try {
      // 嘗試使用 EyeDropper API
      if (window.EyeDropper) {
        const eyeDropper = new EyeDropper();
        const result = await eyeDropper.open();
        const hex = result.sRGBHex.toUpperCase();
        setColorFromHex(hex);
        showStatus('顏色吸取成功！', 'success');
        return;
      }

      // 使用 content script
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        showStatus('無法取得當前分頁', 'error');
        return;
      }

      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });

      chrome.tabs.sendMessage(tab.id, { action: 'startPicking' });
      window.close();

    } catch (err) {
      if (err.name !== 'AbortError') {
        showStatus('吸取顏色時發生錯誤', 'error');
        console.error(err);
      }
    }
  });
}

// 從 HSL 更新所有顏色顯示
function updateColorFromHSL() {
  const rgb = hslToRgb(currentHue, currentSaturation, currentLightness);
  const hex = rgbToHex(rgb.r, rgb.g, rgb.b);

  // 更新顯示
  hexValue.textContent = hex;
  currentHexDisplay.textContent = hex;
  rValue.value = rgb.r;
  gValue.value = rgb.g;
  bValue.value = rgb.b;
  hslValue.textContent = `${currentHue}°, ${currentSaturation}%, ${currentLightness}%`;

  // 更新顏色預覽
  currentColorDisplay.style.backgroundColor = hex;
  palettePreviewColor.style.backgroundColor = hex;
  palettePreviewColor.textContent = hex;

  // 更新飽和度選擇器背景
  const pureColor = `hsl(${currentHue}, 100%, 50%)`;
  saturationPicker.style.backgroundColor = pureColor;

  // 更新色相滑桿位置
  hueHandle.style.left = `${(currentHue / 360) * 100}%`;
}

// 從 RGB 更新
function updateColorFromRGB(r, g, b) {
  const hsl = rgbToHsl(r, g, b);
  currentHue = hsl.h;
  currentSaturation = hsl.s;
  currentLightness = hsl.l;
  updateColorFromHSL();
}

// 從 HEX 設置顏色
function setColorFromHex(hex) {
  const rgb = hexToRgb(hex);
  if (rgb) {
    updateColorFromRGB(rgb.r, rgb.g, rgb.b);
  }
}

// 生成調色盤
function generatePalette(type) {
  const paletteDisplay = document.getElementById('paletteDisplay');
  paletteDisplay.classList.remove('hidden');
  paletteDisplay.innerHTML = '';

  let colors = [];

  if (type === 'monochromatic') {
    // 單色調色盤：不同亮度
    for (let i = 0; i < 5; i++) {
      const l = 20 + i * 15;
      const rgb = hslToRgb(currentHue, currentSaturation, l);
      colors.push(rgbToHex(rgb.r, rgb.g, rgb.b));
    }
  } else if (type === 'complementary') {
    // 互補色調色盤
    const complementHue = (currentHue + 180) % 360;

    colors.push(rgbToHex(...Object.values(hslToRgb(currentHue, currentSaturation, currentLightness))));
    colors.push(rgbToHex(...Object.values(hslToRgb(currentHue, currentSaturation, 30))));
    colors.push(rgbToHex(...Object.values(hslToRgb(complementHue, currentSaturation, currentLightness))));
    colors.push(rgbToHex(...Object.values(hslToRgb(complementHue, currentSaturation, 30))));
    colors.push(rgbToHex(...Object.values(hslToRgb(complementHue, currentSaturation, 70))));
  }

  colors.forEach(color => {
    const colorDiv = document.createElement('div');
    colorDiv.className = 'palette-color';
    colorDiv.style.backgroundColor = color;
    colorDiv.dataset.hex = color;
    colorDiv.addEventListener('click', () => {
      setColorFromHex(color);
      copyToClipboard(color);
    });
    paletteDisplay.appendChild(colorDiv);
  });

  // 更新按鈕狀態
  document.getElementById('monochromaticBtn').classList.toggle('active', type === 'monochromatic');
  document.getElementById('complementaryBtn').classList.toggle('active', type === 'complementary');
}

// 顏色轉換函數
function hslToRgb(h, s, l) {
  s /= 100;
  l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = n => {
    const k = (n + h / 30) % 12;
    return l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
  };
  return {
    r: Math.round(f(0) * 255),
    g: Math.round(f(8) * 255),
    b: Math.round(f(4) * 255)
  };
}

function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h, s, l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
    h *= 360;
  }

  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

function rgbToHex(r, g, b) {
  return '#' + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('').toUpperCase();
}

function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : null;
}

// 複製到剪貼簿
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    showStatus('已複製: ' + text, 'success');
  } catch (err) {
    showStatus('複製失敗', 'error');
  }
}

// 顯示狀態訊息
function showStatus(message, type = '') {
  const status = document.getElementById('status');
  status.textContent = message;
  status.className = 'status show ' + type;
  setTimeout(() => {
    status.className = 'status';
  }, 2000);
}

// 監聽來自 content script 的訊息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === 'colorPicked') {
    setColorFromHex(message.color);
    showStatus('顏色吸取成功！', 'success');
  }
});
