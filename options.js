// 页面加载完成后初始化
document.addEventListener('DOMContentLoaded', () => {
  loadPhoneList();
  setupEventListeners();
});

// 加载手机号列表
async function loadPhoneList() {
  const phoneList = document.getElementById('phoneList');
  const result = await chrome.storage.local.get(['phones']);
  const phones = result.phones || [];

  // 更新统计
  updateStats(phones.length);

  if (phones.length === 0) {
    phoneList.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">📭</div>
        <div class="empty-state-text">暂无保存的手机号</div>
        <div class="empty-state-hint">在上方添加您的第一个手机号</div>
      </div>
    `;
    return;
  }

  phoneList.innerHTML = phones.map((phone, index) => `
    <div class="phone-card" data-index="${index}">
      <div class="phone-info view-mode">
        <div class="phone-number">${formatPhoneNumber(phone.number)}</div>
        ${phone.label ? `<div class="phone-label">${escapeHtml(phone.label)}</div>` : '<div class="phone-label" style="color: #ccc;">无标签</div>'}
      </div>
      
      <div class="edit-form">
        <div class="form-row">
          <div class="form-group" style="flex: 2;">
            <input type="tel" class="edit-number" value="${phone.number}" placeholder="手机号" maxlength="11">
          </div>
          <div class="form-group" style="flex: 1;">
            <input type="text" class="edit-label" value="${escapeHtml(phone.label || '')}" placeholder="标签">
          </div>
        </div>
        <div class="edit-actions">
          <button class="btn btn-success btn-save-edit" data-index="${index}">
            <span>✓</span> 保存
          </button>
          <button class="btn btn-secondary btn-cancel-edit" data-index="${index}">
            <span>✕</span> 取消
          </button>
        </div>
      </div>

      <div class="phone-actions view-actions">
        <button class="btn-icon btn-secondary btn-edit" data-index="${index}" title="编辑">
          ✏️
        </button>
        <button class="btn-icon btn-danger btn-delete" data-index="${index}" title="删除">
          🗑️
        </button>
      </div>
    </div>
  `).join('');

  // 绑定事件
  bindCardEvents();
}

// 绑定卡片事件
function bindCardEvents() {
  // 编辑按钮
  document.querySelectorAll('.btn-edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const index = parseInt(e.currentTarget.dataset.index);
      startEdit(index);
    });
  });

  // 删除按钮
  document.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const index = parseInt(e.currentTarget.dataset.index);
      await deletePhone(index);
    });
  });

  // 保存编辑
  document.querySelectorAll('.btn-save-edit').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const index = parseInt(e.currentTarget.dataset.index);
      await saveEdit(index);
    });
  });

  // 取消编辑
  document.querySelectorAll('.btn-cancel-edit').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const index = parseInt(e.currentTarget.dataset.index);
      cancelEdit(index);
    });
  });
}

// 设置事件监听器
function setupEventListeners() {
  // 添加手机号
  document.getElementById('addPhoneBtn').addEventListener('click', addPhone);

  // 回车键添加
  document.getElementById('newPhoneNumber').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      addPhone();
    }
  });

  document.getElementById('newPhoneLabel').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      addPhone();
    }
  });

  // 输入时清除错误状态
  document.getElementById('newPhoneNumber').addEventListener('input', (e) => {
    e.target.classList.remove('error');
    document.getElementById('phoneValidation').classList.remove('show');
  });
}

// 添加手机号
async function addPhone() {
  const numberInput = document.getElementById('newPhoneNumber');
  const labelInput = document.getElementById('newPhoneLabel');
  const validationMsg = document.getElementById('phoneValidation');

  const number = numberInput.value.trim();
  const label = labelInput.value.trim();

  // 验证手机号
  if (!isValidPhoneNumber(number)) {
    numberInput.classList.add('error');
    validationMsg.classList.add('show');
    numberInput.focus();
    return;
  }

  // 获取现有手机号
  const result = await chrome.storage.local.get(['phones']);
  const phones = result.phones || [];

  // 检查是否已存在
  if (phones.some(p => p.number === number)) {
    showToast('该手机号已存在', 'error');
    return;
  }

  // 添加新手机号
  phones.push({
    number: number,
    label: label,
    createdAt: Date.now()
  });

  // 保存
  await chrome.storage.local.set({ phones });

  // 清空输入
  numberInput.value = '';
  labelInput.value = '';
  numberInput.classList.remove('error');
  validationMsg.classList.remove('show');

  // 刷新列表
  await loadPhoneList();

  showToast('手机号添加成功', 'success');
}

// 开始编辑
function startEdit(index) {
  const card = document.querySelector(`.phone-card[data-index="${index}"]`);
  card.classList.add('editing');
  
  const viewMode = card.querySelector('.phone-info.view-mode');
  const editForm = card.querySelector('.edit-form');
  const viewActions = card.querySelector('.view-actions');

  viewMode.style.display = 'none';
  editForm.classList.add('active');
  viewActions.style.display = 'none';

  // 聚焦到输入框
  card.querySelector('.edit-number').focus();
}

// 保存编辑
async function saveEdit(index) {
  const card = document.querySelector(`.phone-card[data-index="${index}"]`);
  const numberInput = card.querySelector('.edit-number');
  const labelInput = card.querySelector('.edit-label');

  const number = numberInput.value.trim();
  const label = labelInput.value.trim();

  // 验证
  if (!isValidPhoneNumber(number)) {
    showToast('请输入有效的11位手机号', 'error');
    numberInput.focus();
    return;
  }

  // 获取现有手机号
  const result = await chrome.storage.local.get(['phones']);
  const phones = result.phones || [];

  // 检查是否与其他手机号重复
  const duplicateIndex = phones.findIndex((p, i) => p.number === number && i !== index);
  if (duplicateIndex !== -1) {
    showToast('该手机号已存在', 'error');
    return;
  }

  // 更新
  phones[index] = {
    ...phones[index],
    number: number,
    label: label,
    updatedAt: Date.now()
  };

  await chrome.storage.local.set({ phones });
  await loadPhoneList();
  showToast('修改已保存', 'success');
}

// 取消编辑
function cancelEdit(index) {
  loadPhoneList(); // 重新加载以恢复原始状态
}

// 删除手机号
async function deletePhone(index) {
  if (!confirm('确定要删除这个手机号吗？')) {
    return;
  }

  const result = await chrome.storage.local.get(['phones']);
  const phones = result.phones || [];

  phones.splice(index, 1);
  await chrome.storage.local.set({ phones });

  await loadPhoneList();
  showToast('手机号已删除', 'success');
}

// 更新统计
function updateStats(count) {
  const statsSection = document.getElementById('statsSection');
  const totalCount = document.getElementById('totalCount');

  if (count > 0) {
    statsSection.style.display = 'flex';
    totalCount.textContent = count;
  } else {
    statsSection.style.display = 'none';
  }
}

// 验证手机号
function isValidPhoneNumber(number) {
  // 中国大陆手机号规则：1开头，第二位3-9，共11位
  const phoneRegex = /^1[3-9]\d{9}$/;
  return phoneRegex.test(number);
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
  if (!text) return '';
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 显示提示
function showToast(message, type = 'success') {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.classList.add('show');

  setTimeout(() => {
    toast.classList.remove('show');
  }, 2500);
}
