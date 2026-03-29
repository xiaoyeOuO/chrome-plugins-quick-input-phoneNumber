(function() {
  'use strict';

  // 避免重复注入
  if (window.phoneFillExtensionLoaded) {
    return;
  }
  window.phoneFillExtensionLoaded = true;

  // 手机号输入框检测关键词
  const PHONE_KEYWORDS = {
    // 中文关键词
    chinese: [
      '手机', '电话', '手机号', '手机号码', '联系电话', '联系方式',
      '电话号', '电话号码', '手机号', '手机码', '移动号码',
      '手机电话', '联系手机', '手机联系方式'
    ],
    // 英文关键词
    english: [
      'phone', 'mobile', 'cellphone', 'cell', 'telephone', 'tel',
      'mobilephone', 'phone_number', 'mobile_number', 'cell_number',
      'telnum', 'phonenum', 'mobilenum'
    ],
    // 属性名关键词
    attributes: [
      'phone', 'mobile', 'tel', 'cellphone', 'cell', 'telephone',
      'mobilephone', 'phone_number', 'mobile_number', 'telnum'
    ]
  };

  // 排除的关键词（可能是座机或其他非手机号字段）
  const EXCLUDE_KEYWORDS = [
    '固定电话', '座机', '传真', 'fax', 'landline', 'home_phone', 'work_phone',
    '验证码', 'captcha', 'verify', 'verification', 'code', 'yz', 'check'
  ];

  // 存储已处理的输入框
  const processedInputs = new WeakSet();

  // 当前活动的下拉菜单
  let activeDropdown = null;

  // 初始化
  function init() {
    // 监听来自popup的消息
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
      if (request.action === 'showDropdown') {
        showAllPhoneDropdowns();
        sendResponse({ success: true });
      }
      return true;
    });

    // 监听自定义事件（从popup触发）
    window.addEventListener('phoneFill:trigger', () => {
      showAllPhoneDropdowns();
    });

    // 扫描页面上的输入框
    scanForPhoneInputs();

    // 监听DOM变化，处理动态加载的内容
    observeDOMChanges();

    // 监听输入框焦点事件
    document.addEventListener('focusin', handleFocusIn, true);
    document.addEventListener('focusout', handleFocusOut, true);
  }

  // 扫描页面上的手机号输入框
  function scanForPhoneInputs() {
    const inputs = document.querySelectorAll('input[type="text"], input:not([type])');
    inputs.forEach(input => {
      // 排除 type="button" 的输入框
      if (input.type === 'button') {
        return;
      }
      if (!processedInputs.has(input) && isPhoneInput(input)) {
        processedInputs.add(input);
        enhanceInput(input);
      }
    });
  }

  // 判断是否为手机号输入框
  function isPhoneInput(input) {
    // 首先检查是否应该排除（验证码等）
    const attributes = {
      name: (input.name || '').toLowerCase(),
      id: (input.id || '').toLowerCase(),
      placeholder: (input.placeholder || '').toLowerCase(),
      class: (input.className || '').toLowerCase(),
      autocomplete: (input.autocomplete || '').toLowerCase()
    };

    // 检查关联的label
    const labelText = getAssociatedLabelText(input).toLowerCase();

    // 检查是否有排除关键词（优先级最高）
    const allText = `${attributes.name} ${attributes.id} ${attributes.placeholder} ${attributes.class} ${labelText}`;
    for (const exclude of EXCLUDE_KEYWORDS) {
      if (allText.includes(exclude.toLowerCase())) {
        return false;
      }
    }

    // 检查是否匹配手机号关键词
    const allKeywords = [
      ...PHONE_KEYWORDS.chinese,
      ...PHONE_KEYWORDS.english,
      ...PHONE_KEYWORDS.attributes
    ];

    for (const keyword of allKeywords) {
      if (attributes.name.includes(keyword) ||
          attributes.id.includes(keyword) ||
          attributes.placeholder.includes(keyword) ||
          attributes.class.includes(keyword) ||
          attributes.autocomplete.includes(keyword) ||
          labelText.includes(keyword)) {
        return true;
      }
    }

    // 检查placeholder中是否包含手机号
    if (/1[3-9]\d{9}/.test(attributes.placeholder)) {
      return true;
    }

    // 检查input当前值是否包含手机号
    const inputValue = (input.value || '').trim();
    if (/1[3-9]\d{9}/.test(inputValue)) {
      return true;
    }

    return false;
  }

  // 获取关联的label文本
  function getAssociatedLabelText(input) {
    // 通过for属性关联的label
    if (input.id) {
      const label = document.querySelector(`label[for="${input.id}"]`);
      if (label) {
        return label.textContent || '';
      }
    }

    // 父元素是label
    let parent = input.parentElement;
    while (parent && parent.tagName !== 'LABEL') {
      parent = parent.parentElement;
      if (!parent || parent.tagName === 'FORM' || parent.tagName === 'BODY') {
        break;
      }
    }
    if (parent && parent.tagName === 'LABEL') {
      return parent.textContent || '';
    }

    // 相邻的label
    const prevLabel = input.previousElementSibling;
    if (prevLabel && prevLabel.tagName === 'LABEL') {
      return prevLabel.textContent || '';
    }

    return '';
  }

  // 增强输入框功能
  function enhanceInput(input) {
    // 添加数据属性标记
    input.dataset.phoneFill = 'true';

    // 添加输入事件监听，用于实时检测
    input.addEventListener('input', debounce(async (e) => {
      const value = e.target.value.trim();
      // 如果输入的是手机号格式，显示填充按钮
      if (value.length >= 3 && /^1[3-9]/.test(value)) {
        // 可以在这里添加自动提示逻辑
      }
    }, 300));
  }

  // 处理输入框获得焦点
  function handleFocusIn(e) {
    const input = e.target;
    // 排除 type="button" 的输入框
    if (input.tagName === 'INPUT' && input.type !== 'button' && isPhoneInput(input)) {
      // 立即关闭之前的下拉菜单
      if (activeDropdown) {
        hideDropdownImmediately();
      }
      // 延迟显示下拉菜单，避免快速切换时的闪烁
      setTimeout(() => {
        if (document.activeElement === input) {
          showDropdown(input);
        }
      }, 100);
    }
  }

  // 处理输入框失去焦点
  function handleFocusOut(e) {
    // 延迟关闭，允许点击下拉菜单或切换到另一个输入框
    setTimeout(() => {
      // 如果焦点在下拉菜单内或另一个手机号输入框，不关闭
      if (activeDropdown) {
        const activeEl = document.activeElement;
        const isInsideDropdown = activeDropdown.contains(activeEl);
        const isPhoneInputFocused = activeEl && 
                                     activeEl.tagName === 'INPUT' && 
                                     activeEl.type !== 'button' && 
                                     activeEl.dataset.phoneFill === 'true';
        
        if (!isInsideDropdown && !isPhoneInputFocused) {
          hideDropdown();
        }
      }
    }, 150);
  }

  // 立即隐藏下拉菜单（无动画）
  function hideDropdownImmediately() {
    if (activeDropdown) {
      if (activeDropdown.parentNode) {
        activeDropdown.parentNode.removeChild(activeDropdown);
      }
      activeDropdown = null;
    }
  }

  // 显示下拉菜单
  async function showDropdown(input) {
    // 如果已经有活动的下拉菜单，先立即关闭
    if (activeDropdown) {
      hideDropdownImmediately();
    }

    // 获取保存的手机号
    const phones = await getStoredPhones();
    if (phones.length === 0) {
      return; // 没有保存的手机号，不显示下拉菜单
    }

    // 创建下拉菜单
    const dropdown = createDropdown(phones, input);
    document.body.appendChild(dropdown);
    activeDropdown = dropdown;

    // 定位下拉菜单
    positionDropdown(dropdown, input);

    // 添加动画
    requestAnimationFrame(() => {
      dropdown.classList.add('show');
    });
  }

  // 创建下拉菜单元素
  function createDropdown(phones, targetInput) {
    const dropdown = document.createElement('div');
    dropdown.className = 'phone-fill-dropdown';
    dropdown.id = 'phoneFillDropdown';

    const header = document.createElement('div');
    header.className = 'phone-fill-dropdown-header';
    header.innerHTML = '<span>📱</span> 选择手机号';
    dropdown.appendChild(header);

    const list = document.createElement('div');
    list.className = 'phone-fill-dropdown-list';

    phones.forEach((phone, index) => {
      const item = document.createElement('div');
      item.className = 'phone-fill-dropdown-item';
      item.innerHTML = `
        <div class="phone-fill-number">${formatPhoneNumber(phone.number)}</div>
        ${phone.label ? `<div class="phone-fill-label">${escapeHtml(phone.label)}</div>` : ''}
      `;
      item.addEventListener('click', () => {
        fillInput(targetInput, phone.number);
        hideDropdown();
      });
      list.appendChild(item);
    });

    dropdown.appendChild(list);

    // 管理按钮
    const footer = document.createElement('div');
    footer.className = 'phone-fill-dropdown-footer';
    footer.innerHTML = '<span>⚙️ 管理手机号</span>';
    footer.addEventListener('click', () => {
      chrome.runtime.sendMessage({ action: 'openOptions' });
      hideDropdown();
    });
    dropdown.appendChild(footer);

    // 点击下拉菜单外部关闭
    const clickOutsideHandler = (e) => {
      if (!dropdown.contains(e.target) && e.target !== targetInput) {
        hideDropdown();
        document.removeEventListener('click', clickOutsideHandler);
      }
    };
    setTimeout(() => {
      document.addEventListener('click', clickOutsideHandler);
    }, 0);

    return dropdown;
  }

  // 定位下拉菜单
  function positionDropdown(dropdown, input) {
    const rect = input.getBoundingClientRect();
    const dropdownHeight = 250; // 预估高度
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;

    // 默认显示在输入框下方
    let top = rect.bottom + window.scrollY + 8;
    let left = rect.left + window.scrollX;

    // 如果下方空间不足，显示在上方
    if (spaceBelow < dropdownHeight && spaceAbove > dropdownHeight) {
      top = rect.top + window.scrollY - dropdownHeight - 8;
    }

    // 确保不超出视口右边界
    const dropdownWidth = 280;
    if (left + dropdownWidth > window.innerWidth) {
      left = window.innerWidth - dropdownWidth - 16;
    }

    dropdown.style.top = `${top}px`;
    dropdown.style.left = `${left}px`;
  }

  // 隐藏下拉菜单
  function hideDropdown() {
    if (activeDropdown) {
      activeDropdown.classList.remove('show');
      setTimeout(() => {
        if (activeDropdown && activeDropdown.parentNode) {
          activeDropdown.parentNode.removeChild(activeDropdown);
        }
        activeDropdown = null;
      }, 200);
    }
  }

  // 填充输入框
  function fillInput(input, phoneNumber) {
    input.value = phoneNumber;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.dispatchEvent(new Event('blur', { bubbles: true }));
  }

  // 显示所有手机号输入框的下拉菜单
  async function showAllPhoneDropdowns() {
    const inputs = document.querySelectorAll('input[data-phone-fill="true"]');
    const phones = await getStoredPhones();

    if (phones.length === 0) {
      // 显示提示
      showNotification('请先添加手机号', 'warning');
      return;
    }

    if (inputs.length === 0) {
      showNotification('未检测到手机号输入框', 'warning');
      return;
    }

    // 为每个输入框显示下拉菜单
    inputs.forEach((input, index) => {
      setTimeout(() => {
        input.focus();
        showDropdown(input);
      }, index * 100);
    });
  }

  // 获取存储的手机号
  async function getStoredPhones() {
    try {
      const result = await chrome.storage.local.get(['phones']);
      return result.phones || [];
    } catch (error) {
      console.error('获取手机号失败:', error);
      return [];
    }
  }

  // 显示通知
  function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `phone-fill-notification phone-fill-notification-${type}`;
    notification.textContent = message;
    document.body.appendChild(notification);

    requestAnimationFrame(() => {
      notification.classList.add('show');
    });

    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => {
        if (notification.parentNode) {
          notification.parentNode.removeChild(notification);
        }
      }, 300);
    }, 3000);
  }

  // 监听DOM变化
  function observeDOMChanges() {
    const observer = new MutationObserver((mutations) => {
      let shouldScan = false;
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          for (const node of mutation.addedNodes) {
            if (node.nodeType === Node.ELEMENT_NODE) {
              if (node.tagName === 'INPUT' || node.querySelectorAll) {
                shouldScan = true;
                break;
              }
            }
          }
        }
      });

      if (shouldScan) {
        debouncedScan();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  // 防抖扫描
  const debouncedScan = debounce(scanForPhoneInputs, 500);

  // 防抖函数
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  // 格式化手机号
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

  // 启动
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
