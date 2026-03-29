// 获取存储的手机号
document.addEventListener('DOMContentLoaded', async () => {
  await loadPhoneList();
  setupEventListeners();
});

// 加载手机号列表
async function loadPhoneList() {
  const phoneList = document.getElementById('phoneList');
  const result = await chrome.storage.local.get(['phones']);
  const phones = result.phones || [];

  if (phones.length === 0) {
    phoneList.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <div class="empty-state-text">暂无保存的手机号</div>
        <div class="empty-state-text" style="font-size: 12px; margin-top: 8px;">点击"管理手机号"添加</div>
      </div>
    `;
    return;
  }

  phoneList.innerHTML = phones.map((phone, index) => `
    <div class="phone-item">
      <div class="phone-info">
        <div class="phone-number">${formatPhoneNumber(phone.number)}</div>
        ${phone.label ? `<div class="phone-label">${escapeHtml(phone.label)}</div>` : ''}
      </div>
      <div class="phone-actions">
        <button class="btn-icon btn-copy" data-index="${index}" title="复制到剪贴板">
          📋
        </button>
      </div>
    </div>
  `).join('');

  // 添加复制按钮事件
  document.querySelectorAll('.btn-copy').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const index = parseInt(e.target.dataset.index);
      const phone = phones[index];
      await copyToClipboard(phone.number);
      showToast('已复制到剪贴板');
    });
  });
}

// 设置事件监听器
function setupEventListeners() {
  // 打开选项页面
  document.getElementById('openOptions').addEventListener('click', () => {
    chrome.runtime.openOptionsPage();
  });

  // 填充当前页面
  document.getElementById('fillCurrentPage').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: triggerFillPhoneInputs
      });
      showToast('已尝试填充手机号输入框');
    } catch (error) {
      showToast('无法在此页面使用此功能');
    }
  });
}

// 触发填充函数（在内容脚本中执行）
function triggerFillPhoneInputs() {
  // 触发自定义事件，通知内容脚本显示下拉菜单
  window.dispatchEvent(new CustomEvent('phoneFill:trigger'));
}

// 复制到剪贴板
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (err) {
    // 降级方案
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  }
}

// 格式化手机号显示
function formatPhoneNumber(number) {
  const cleaned = number.replace(/\D/g, '');
  if (cleaned.length === 11) {
    return cleaned.replace(/(\d{3})(\d{4})(\d{4})/, '$1 $2 $3');
  }
  return number;
}

// HTML转义
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 显示提示
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  
  setTimeout(() => {
    toast.classList.remove('show');
  }, 2000);
}
