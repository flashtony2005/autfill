class PopupManager {
  constructor() {
    this.currentTab = null;
    this.detectedForms = [];
    this.parsedFileData = null;
    this.aiConfig = null;
    this.cachedFieldAliases = {}; // 缓存的字段别名

    this.initElements();
    this.initEventListeners();
    this.loadSettings();
    this.learnFieldAliasesFromStorage(); // 从存储中学习字段别名
    this.detectForms();
  }

  initElements() {
    this.formInfoSection = document.getElementById("formInfoSection");
    this.formCount = document.getElementById("formCount");
    this.formTypeBadge = document.getElementById("formTypeBadge");
    this.generateBtn = document.getElementById("generateBtn");
    this.dropArea = document.getElementById("dropArea");
    this.fileInput = document.getElementById("fileInput");
    this.previewArea = document.getElementById("previewArea");
    this.previewContent = document.getElementById("previewContent");
    this.fillFromFileBtn = document.getElementById("fillFromFileBtn");
    this.statusSection = document.getElementById("statusSection");
    this.statusContent = document.getElementById("statusContent");
    this.messageContainer = document.getElementById("messageContainer");
    this.dialogInput = document.getElementById("dialogInput");
    this.fillFromDialogBtn = document.getElementById("fillFromDialogBtn");
    this.clearDialogBtn = document.getElementById("clearDialogBtn");
    this.settingsBtn = document.getElementById("settingsBtn");
    this.openInTabBtn = document.getElementById("openInTabBtn");
    this.closeBtn = document.getElementById("closeBtn");
  }

  initEventListeners() {
    this.generateBtn.addEventListener("click", () => this.handleGenerate());
    this.fillFromFileBtn.addEventListener("click", () => this.handleFillFromFile());
    this.fillFromDialogBtn.addEventListener("click", () => this.handleFillFromDialog());
    this.clearDialogBtn.addEventListener("click", () => this.handleClearDialog());
    this.settingsBtn.addEventListener("click", () => this.handleSettingsClick());

    // 在新标签页打开
    if (this.openInTabBtn) {
      this.openInTabBtn.addEventListener("click", () => this.handleOpenInTab());
    }

    // 关闭按钮
    if (this.closeBtn) {
      this.closeBtn.addEventListener("click", () => this.handleClose());
    }

    this.dropArea.addEventListener("click", () => this.fileInput.click());
    this.fileInput.addEventListener("change", (e) => this.handleFileSelect(e.target.files));

    this.dropArea.addEventListener("dragover", (e) => {
      e.preventDefault();
      this.dropArea.classList.add("drag-over");
    });
    this.dropArea.addEventListener("dragleave", () => {
      this.dropArea.classList.remove("drag-over");
    });
    this.dropArea.addEventListener("drop", (e) => {
      e.preventDefault();
      this.dropArea.classList.remove("drag-over");
      this.handleFileSelect(e.dataTransfer.files);
    });

    document.querySelectorAll('input[name="formType"]').forEach(radio => {
      radio.addEventListener("change", () => this.saveFormTypePreference());
    });

    // 监听剪贴板
    this.initClipboardListener();
  }

  // 初始化剪贴板监听
  initClipboardListener() {
    // 方法1：监听 paste 事件（用户在 popup 中粘贴时）
    document.addEventListener("paste", (e) => {
      const clipboardData = e.clipboardData || window.clipboardData;
      const pastedText = clipboardData.getData("text");
      if (pastedText && this.dialogInput) {
        // 如果焦点不在输入框，自动填充到对话框
        if (document.activeElement !== this.dialogInput) {
          e.preventDefault();
          this.dialogInput.value = pastedText;
          this.dialogInput.focus();
          this.showMessage("已从剪贴板粘贴内容", "info");
          console.log("[Popup] 📋 从剪贴板粘贴:", pastedText.substring(0, 50) + "...");
        }
      }
    });

    // 方法2：定时检查剪贴板（需要用户授权）
    this.startClipboardPolling();

    // 方法3：添加"从剪贴板粘贴"按钮功能
    this.addPasteButton();
  }

  // 定时轮询剪贴板
  async startClipboardPolling() {
    this.lastClipboardContent = "";

    // 每2秒检查一次剪贴板
    this.clipboardInterval = setInterval(async () => {
      try {
        // 需要用户授权 clipboard-read 权限
        const text = await navigator.clipboard.readText();
        if (text && text !== this.lastClipboardContent && text.trim().length > 0) {
          this.lastClipboardContent = text;
          // 检测到新的剪贴板内容，显示提示
          this.showClipboardNotification(text);
        }
      } catch (err) {
        // 用户未授权或不支持，静默失败
        // console.log("[Popup] 剪贴板读取需要授权");
      }
    }, 2000);
  }

  // 显示剪贴板内容通知
  showClipboardNotification(text) {
    // 如果对话框为空，显示提示
    if (!this.dialogInput.value.trim()) {
      const preview = text.length > 30 ? text.substring(0, 30) + "..." : text;
      this.showMessage(`检测到剪贴板内容: "${preview}"，点击粘贴按钮使用`, "info");
    }
  }

  // 添加粘贴按钮
  addPasteButton() {
    const dialogActions = document.querySelector(".dialog-actions");
    if (dialogActions && !document.getElementById("pasteFromClipboardBtn")) {
      const pasteBtn = document.createElement("button");
      pasteBtn.id = "pasteFromClipboardBtn";
      pasteBtn.className = "btn btn-secondary";
      pasteBtn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
          <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
        </svg>
        粘贴
      `;
      pasteBtn.title = "从剪贴板粘贴";
      pasteBtn.addEventListener("click", () => this.handlePasteFromClipboard());

      // 插入到清空按钮之前
      dialogActions.insertBefore(pasteBtn, this.clearDialogBtn);
    }
  }

  // 从剪贴板粘贴
  async handlePasteFromClipboard() {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        this.dialogInput.value = text;
        this.dialogInput.focus();
        this.showMessage("已从剪贴板粘贴内容", "success");
        console.log("[Popup] 📋 手动粘贴剪贴板内容:", text.substring(0, 50) + "...");
      } else {
        this.showMessage("剪贴板为空", "info");
      }
    } catch (err) {
      console.error("[Popup] 剪贴板读取失败:", err);
      this.showMessage("无法读取剪贴板，请手动粘贴 (Ctrl+V)", "error");
    }
  }

  async loadSettings() {
    const result = await chrome.storage.local.get(["aiConfig", "userPreferences"]);
    this.aiConfig = result.aiConfig || {
      provider: "openai",
      apiKey: "",
      model: "gpt-3.5-turbo",
      temperature: 0.7,
      maxTokens: 1000
    };

    if (result.userPreferences) {
      const selectedType = document.querySelector(`input[name="formType"][value="${result.userPreferences.formType}"]`);
      if (selectedType) selectedType.checked = true;
    }
  }

  async saveFormTypePreference() {
    const formType = document.querySelector('input[name="formType"]:checked')?.value || "general";
    await chrome.storage.local.set({ userPreferences: { formType } });
  }

  async detectForms() {
    console.log("[Popup] 🔍 开始检测表单...");
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      this.currentTab = tab;
      console.log("[Popup] 📄 当前标签页:", { id: tab.id, url: tab.url });

      if (tab.url.startsWith("chrome://") || tab.url.startsWith("about:")) {
        console.log("[Popup] ❌ 浏览器内置页面，无法使用");
        this.showMessage("无法在浏览器内置页面使用此功能", "error");
        this.disableUI();
        return;
      }

      // 获取 URL 路径（去除查询参数和 hash）
      const urlPath = this.getUrlPath(tab.url);
      console.log("[Popup] 📍 URL 路径:", urlPath);

      // 检查缓存是否已有该 URL 的解析结果
      const cachedData = await this.getCachedFormData(urlPath);
      if (cachedData) {
        console.log("[Popup] ✅ 从缓存加载表单数据:", cachedData);
        this.showMessage("从缓存加载表单数据", "info");

        // 使用缓存的 AI 解析结果验证表单
        const verifyResponse = await new Promise((resolve) => {
          chrome.tabs.sendMessage(tab.id, {
            type: "VERIFY_AI_FORM",
            aiData: cachedData.aiData
          }, resolve);
        });

        if (verifyResponse && verifyResponse.success && verifyResponse.form) {
          this.detectedForms = [verifyResponse.form];
          this.updateFormInfo();
          return;
        }
      }

      console.log("[Popup] 📤 发送 DETECT_FORMS 消息到 content script...");

      // 先尝试注入 content script
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: ["content/form-detector.js", "content/content-injector.js", "content/content.js"]
        });
        console.log("[Popup] ✅ Content script 注入成功");

        // 等待一下让 script 初始化
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (scriptError) {
        console.log("[Popup] ⚠️ Content script 可能已经注入:", scriptError.message);
      }

      chrome.tabs.sendMessage(tab.id, { type: "DETECT_FORMS" }, async (response) => {
        console.log("[Popup] 📥 收到 content script 响应:", response);
        console.log("[Popup] 📥 chrome.runtime.lastError:", chrome.runtime.lastError);

        if (chrome.runtime.lastError) {
          console.error("[Popup] ❌ 消息发送失败:", chrome.runtime.lastError.message);
          this.showMessage("请先刷新页面然后重试", "error");
          return;
        }

        if (response && response.success && response.forms && response.forms.length > 0) {
          console.log("[Popup] ✅ 检测到表单数量:", response.forms.length);
          console.log("[Popup] 📋 表单详情:", response.forms.map(f => ({
            id: f.id,
            type: f.type,
            fieldsCount: f.fields?.length,
            fields: f.fields?.map(field => field.name)
          })));
          this.detectedForms = response.forms;
          this.updateFormInfo();

          // 使用 AI 解析并缓存结果
          await this.analyzeAndCacheWithAI(tab.id, urlPath);
        } else {
          console.log("[Popup] ⚠️ 未检测到表单，尝试 AI 解析...");
          console.log("[Popup] 📋 响应详情:", {
            success: response?.success,
            formsExist: !!response?.forms,
            formsLength: response?.forms?.length
          });

          // 检查页面是否有输入元素
          try {
            const checkInputsResult = await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              func: () => {
                const inputs = document.querySelectorAll("input:not([type=hidden]), textarea, select");
                return {
                  inputCount: inputs.length,
                  inputs: Array.from(inputs).slice(0, 5).map(input => ({
                    tagName: input.tagName,
                    type: input.type || 'N/A',
                    id: input.id || 'N/A',
                    name: input.name || 'N/A'
                  }))
                };
              }
            });

            const inputInfo = checkInputsResult[0].result;
            console.log("[Popup] 🔍 页面输入元素检查:", inputInfo);

            if (inputInfo.inputCount > 0) {
              this.showMessage(`页面有 ${inputInfo.inputCount} 个输入元素，但未检测到表单结构`, "info");
              // Fallback: Try AI detection
              this.showMessage("尝试使用 AI 解析页面...", "info");
              await this.detectFormsWithAI(tab.id, urlPath);
            } else {
              this.showMessage("页面没有可填充的输入元素", "error");
            }
          } catch (checkError) {
            console.error("[Popup] ❌ 检查输入元素失败:", checkError);
            this.showMessage("页面未检测到表单", "error");
          }
        }
      });
    } catch (error) {
      console.error("[Popup] ❌ 表单检测异常:", error);
      this.showMessage("表单检测失败", "error");
    }
  }

  // 获取 URL 路径（去除查询参数和 hash）
  getUrlPath(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.origin + urlObj.pathname;
    } catch (e) {
      return url;
    }
  }

  // 从 localStorage 获取缓存的表单数据
  async getCachedFormData(urlPath) {
    try {
      const result = await chrome.storage.local.get(["formCache"]);
      const cache = result.formCache || {};
      const cached = cache[urlPath];
      if (cached) {
        console.log("[Popup] 📦 找到缓存数据，URL:", urlPath);
        return cached;
      }
      return null;
    } catch (e) {
      console.error("[Popup] ❌ 获取缓存失败:", e);
      return null;
    }
  }

  // 保存表单数据到 localStorage
  async setCachedFormData(urlPath, aiData) {
    try {
      const result = await chrome.storage.local.get(["formCache"]);
      const cache = result.formCache || {};
      cache[urlPath] = {
        aiData,
        timestamp: Date.now(),
        url: urlPath
      };
      await chrome.storage.local.set({ formCache: cache });
      console.log("[Popup] ✅ 表单数据已缓存:", urlPath);
    } catch (e) {
      console.error("[Popup] ❌ 保存缓存失败:", e);
    }
  }

  // 使用 AI 解析页面并缓存结果
  async analyzeAndCacheWithAI(tabId, urlPath) {
    try {
      if (!this.aiConfig.apiKey) {
        console.log("[Popup] ⚠️ 未配置 API Key，跳过 AI 解析缓存");
        return;
      }

      console.log("[Popup] 🤖 开始 AI 解析页面...");
      this.showMessage("正在使用 AI 解析页面表单...", "info");

      // 获取页面快照
      const snapshotResponse = await new Promise((resolve) => {
        chrome.tabs.sendMessage(tabId, { type: "GET_PAGE_SNAPSHOT" }, resolve);
      });

      if (!snapshotResponse || !snapshotResponse.success) {
        console.log("[Popup] ❌ 无法获取页面快照");
        return;
      }

      // 发送到 AI 解析（包含 URL 和 HTML）
      const aiResponse = await chrome.runtime.sendMessage({
        type: "ANALYZE_FORM_WITH_URL",
        url: urlPath,
        html: snapshotResponse.html,
        options: {
          provider: this.aiConfig.provider,
          apiKey: this.aiConfig.apiKey,
          model: this.aiConfig.model
        }
      });

      if (aiResponse && aiResponse.success && aiResponse.data) {
        // 缓存 AI 解析结果
        await this.setCachedFormData(urlPath, aiResponse.data);
        console.log("[Popup] ✅ AI 解析完成并已缓存");
        this.showMessage("AI 解析完成，结果已缓存", "success");
      }
    } catch (error) {
      console.error("[Popup] ❌ AI 解析缓存失败:", error);
    }
  }

  async detectFormsWithAI(tabId, urlPath) {
    try {
      // 1. Get DOM snapshot
      const snapshotResponse = await chrome.tabs.sendMessage(tabId, { type: "GET_PAGE_SNAPSHOT" });
      if (!snapshotResponse || !snapshotResponse.success) {
        throw new Error("无法获取页面快照");
      }

      // 2. Send to AI (包含 URL 和 HTML)
      const aiResponse = await chrome.runtime.sendMessage({
        type: "ANALYZE_FORM_WITH_URL",
        url: urlPath,
        html: snapshotResponse.html,
        options: {
          provider: this.aiConfig.provider,
          apiKey: this.aiConfig.apiKey,
          model: this.aiConfig.model
        }
      });

      if (!aiResponse || !aiResponse.success) {
        throw new Error(aiResponse.error || "AI 解析失败");
      }

      // 3. 缓存 AI 解析结果
      await this.setCachedFormData(urlPath, aiResponse.data);

      // 4. Verify fields with content script
      const verifyResponse = await chrome.tabs.sendMessage(tabId, {
        type: "VERIFY_AI_FORM",
        aiData: aiResponse.data
      });

      if (verifyResponse && verifyResponse.success && verifyResponse.form) {
        this.detectedForms = [verifyResponse.form];
        this.updateFormInfo();
        this.showMessage("AI 成功识别表单！", "success");
      } else {
        this.showMessage("页面未检测到表单", "error");
      }
    } catch (error) {
      console.error("AI detection error:", error);
      this.showMessage("页面未检测到表单", "error");
    }
  }

  updateFormInfo() {
    if (this.detectedForms.length > 0) {
      this.formInfoSection.style.display = "flex";
      this.formCount.textContent = this.detectedForms.length;

      // 如果有多个表单，显示表单选择器
      if (this.detectedForms.length > 1) {
        this.showFormSelector();
      } else {
        this.hideFormSelector();
      }

      if (this.detectedForms.length > 0) {
        const currentFormIndex = this.selectedFormIndex || 0;
        const currentForm = this.detectedForms[currentFormIndex];

        const typeLabels = {
          email: chrome.i18n.getMessage("formTypeEmail") || "邮件",
          bug: chrome.i18n.getMessage("formTypeBug") || "Bug报告",
          general: chrome.i18n.getMessage("formTypeGeneral") || "通用表单"
        };
        const detectedType = currentForm.type;
        this.formTypeBadge.textContent = typeLabels[detectedType] || detectedType;
        this.formTypeBadge.className = `form-type-badge type-${detectedType}`;

        const typeRadio = document.querySelector(`input[name="formType"][value="${detectedType}"]`);
        if (typeRadio) typeRadio.checked = true;

        // 保存表单模板到 localStorage
        this.saveFormTemplateToStorage(currentForm.fields);
      }
    } else {
      this.formInfoSection.style.display = "none";
      this.hideFormSelector();
    }
  }

  // 显示表单选择器
  showFormSelector() {
    let formSelector = document.getElementById("formSelector");
    if (!formSelector) {
      // 创建表单选择器
      formSelector = document.createElement("section");
      formSelector.id = "formSelector";
      formSelector.className = "form-selector-section";
      formSelector.innerHTML = `
        <h3>选择要填充的表单</h3>
        <div class="form-list" id="formList"></div>
        <div class="form-actions">
          <button class="btn btn-secondary" id="fillAllFormsBtn">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
              <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
            </svg>
            填充所有表单
          </button>
        </div>
      `;

      // 插入到表单信息区域后面
      this.formInfoSection.parentNode.insertBefore(formSelector, this.formInfoSection.nextSibling);

      // 绑定填充所有表单按钮事件
      document.getElementById("fillAllFormsBtn").addEventListener("click", () => this.handleFillAllForms());
    }

    // 更新表单列表
    this.updateFormList();
    formSelector.style.display = "block";
  }

  // 隐藏表单选择器
  hideFormSelector() {
    const formSelector = document.getElementById("formSelector");
    if (formSelector) {
      formSelector.style.display = "none";
    }
  }

  // 更新表单列表
  updateFormList() {
    const formList = document.getElementById("formList");
    if (!formList) return;

    formList.innerHTML = "";

    this.detectedForms.forEach((form, index) => {
      const formItem = document.createElement("div");
      formItem.className = `form-item ${index === (this.selectedFormIndex || 0) ? 'selected' : ''}`;
      formItem.innerHTML = `
        <div class="form-item-header">
          <input type="radio" name="selectedForm" value="${index}" ${index === (this.selectedFormIndex || 0) ? 'checked' : ''}>
          <div class="form-item-info">
            <div class="form-item-title">表单 ${index + 1}</div>
            <div class="form-item-details">${form.fields.length} 个字段 • ${form.type}</div>
          </div>
        </div>
        <div class="form-item-fields">
          ${form.fields.slice(0, 3).map(f => `<span class="field-tag">${f.label || f.name}</span>`).join('')}
          ${form.fields.length > 3 ? `<span class="field-tag more">+${form.fields.length - 3}</span>` : ''}
        </div>
      `;

      // 绑定点击事件
      formItem.addEventListener("click", () => this.selectForm(index));
      formList.appendChild(formItem);
    });
  }

  // 选择表单
  selectForm(index) {
    this.selectedFormIndex = index;

    // 更新选中状态
    document.querySelectorAll(".form-item").forEach((item, i) => {
      item.classList.toggle("selected", i === index);
    });

    // 更新单选按钮
    const radio = document.querySelector(`input[name="selectedForm"][value="${index}"]`);
    if (radio) radio.checked = true;

    // 更新表单类型显示
    this.updateFormInfo();

    console.log(`[Popup] 📋 选择了表单 ${index + 1}:`, this.detectedForms[index]);
  }

  // 获取当前选中的表单
  getCurrentForm() {
    const index = this.selectedFormIndex || 0;
    return this.detectedForms[index];
  }

  // 填充所有表单
  async handleFillAllForms() {
    const dialogContent = this.dialogInput.value.trim();
    if (!dialogContent) {
      this.showMessage("请先输入对话内容", "error");
      return;
    }

    if (this.detectedForms.length === 0) {
      this.showMessage("页面未检测到表单", "error");
      return;
    }

    this.setLoading(true);
    console.log("[Popup] 🔄 开始填充所有表单...");

    try {
      let successCount = 0;
      let totalCount = this.detectedForms.length;

      for (let i = 0; i < this.detectedForms.length; i++) {
        const form = this.detectedForms[i];
        console.log(`[Popup] 📝 填充表单 ${i + 1}/${totalCount}: ${form.id}`);

        try {
          // 为每个表单生成提示词
          const formatPrompt = this.generateFormatPrompt(form.fields, dialogContent);

          // 发送 AI 请求
          const response = await chrome.runtime.sendMessage({
            type: "GENERATE_CONTENT",
            prompt: formatPrompt,
            options: {
              provider: this.aiConfig.provider,
              apiKey: this.aiConfig.apiKey,
              model: this.aiConfig.model,
              temperature: this.aiConfig.temperature || 0.7
            }
          });

          if (response.success) {
            // 填充表单
            await chrome.tabs.sendMessage(this.currentTab.id, {
              type: "FILL_FORM",
              formId: form.id,
              content: response.content,
              isFileData: false
            });
            successCount++;
            console.log(`[Popup] ✅ 表单 ${i + 1} 填充成功`);
          } else {
            console.error(`[Popup] ❌ 表单 ${i + 1} AI 生成失败:`, response.error);
          }
        } catch (error) {
          console.error(`[Popup] ❌ 表单 ${i + 1} 填充失败:`, error);
        }
      }

      if (successCount === totalCount) {
        this.showStatus("success", `成功填充所有 ${totalCount} 个表单！`);
        this.showMessage("所有表单填充完成！", "success");
      } else if (successCount > 0) {
        this.showStatus("success", `成功填充 ${successCount}/${totalCount} 个表单`);
        this.showMessage(`部分表单填充完成 (${successCount}/${totalCount})`, "info");
      } else {
        this.showStatus("error", "所有表单填充失败");
        this.showMessage("表单填充失败", "error");
      }
    } catch (error) {
      console.error("[Popup] ❌ 批量填充失败:", error);
      this.showStatus("error", error.message);
    } finally {
      this.setLoading(false);
    }
  }

  async handleGenerate() {
    if (!this.aiConfig.apiKey) {
      this.showMessage("请先在设置中配置 API 密钥", "error");
      this.showStatus("error", "缺少 API 密钥");
      return;
    }

    if (this.detectedForms.length === 0) {
      this.showMessage("页面未检测到表单", "error");
      this.showStatus("error", "无表单可填充");
      return;
    }

    this.setLoading(true);

    try {
      const formType = document.querySelector('input[name="formType"]:checked')?.value || "general";
      const currentForm = this.getCurrentForm();
      const fields = currentForm.fields;

      const prompt = this.buildPrompt(formType, fields);

      const response = await chrome.runtime.sendMessage({
        type: "GENERATE_CONTENT",
        prompt,
        options: {
          provider: this.aiConfig.provider,
          apiKey: this.aiConfig.apiKey,
          model: this.aiConfig.model,
          temperature: this.aiConfig.temperature || 0.7
        }
      });

      if (response.success) {
        await this.fillFormWithContent(response.content);
        this.showStatus("success", "填充完成！");
      } else {
        this.showStatus("error", response.error || "生成失败");
      }
    } catch (error) {
      console.error("Generation error:", error);
      this.showStatus("error", error.message);
    } finally {
      this.setLoading(false);
    }
  }

  buildPrompt(formType, fields) {
    const fieldDescriptions = fields.map(f => {
      const required = f.required ? "必填" : "选填";
      return `- ${f.label || f.name} (${f.type}, ${required})`;
    }).join("\n");

    // 提取字段名称，用于生成JSON格式要求
    const fieldNames = fields.map(f => f.name).join(", ");

    let prompt = "";
    switch (formType) {
      case "email":
        prompt = `请根据以下邮件表单字段生成一封完整的邮件。\n\n表单字段：\n${fieldDescriptions}\n\n要求：\n1. 语言自然流畅\n2. 根据字段类型生成合适的内容\n3. 请严格按照JSON格式返回，只包含表单字段对应的键值对，键名必须与表单字段名称完全一致\n4. 不要包含任何额外的文本、解释或换行符\n5. 例如：{"name":"张三","email":"zhangsan@example.com"}`;
        break;
      case "bug":
        prompt = `请根据以下 Bug 报告表单字段生成一份详细的 Bug 报告。\n\n表单字段：\n${fieldDescriptions}\n\n要求：\n1. 描述清晰准确\n2. 复现步骤具体可操作\n3. 请严格按照JSON格式返回，只包含表单字段对应的键值对，键名必须与表单字段名称完全一致\n4. 不要包含任何额外的文本、解释或换行符\n5. 例如：{"title":"Bug标题","description":"Bug描述"}`;
        break;
      default:
        prompt = `请根据以下表单字段生成合理的填充内容。\n\n表单字段：\n${fieldDescriptions}\n\n要求：\n1. 内容真实有效\n2. 符合字段类型要求\n3. 请严格按照JSON格式返回，只包含表单字段对应的键值对，键名必须与表单字段名称完全一致\n4. 不要包含任何额外的文本、解释或换行符\n5. 例如：{"${fieldNames}":"对应值"}`;
    }

    return prompt;
  }

  async handleFileSelect(files) {
    if (!files || files.length === 0) return;

    const file = files[0];

    try {
      this.showMessage("正在解析文件...", "info");

      const fileData = await this.readFile(file);
      const format = this.getFileFormat(file);

      if (format === "xlsx" && typeof window.XLSX !== "undefined") {
        const workbook = await window.XLSX.read(fileData, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonData = window.XLSX.utils.sheet_to_json(sheet);

        this.parsedFileData = {
          format: "xlsx",
          content: jsonData,
          fileName: file.name
        };

        this.showPreview(jsonData);
        this.showMessage("文件解析成功！", "success");
      } else if (format === "docx" && typeof window.mammoth !== "undefined") {
        const result = await window.mammoth.extractRawText({ arrayBuffer: fileData });

        this.parsedFileData = {
          format: "docx",
          content: result.value,
          fileName: file.name
        };

        this.showPreview(result.value);
        this.showMessage("文件解析成功！", "success");
      } else {
        throw new Error("缺少必要的库文件，请确保已加载 xlsx.full.min.js 和 mammoth.browser.min.js");
      }
    } catch (error) {
      console.error("File parsing error:", error);
      this.showMessage(`文件解析失败：${error.message}`, "error");
    }
  }

  readFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = () => reject(new Error("文件读取失败"));
      reader.readAsArrayBuffer(file);
    });
  }

  getFileFormat(file) {
    const extensions = {
      ".xlsx": "xlsx",
      ".xls": "xlsx",
      ".docx": "docx",
      ".doc": "docx"
    };
    const ext = "." + file.name.split(".").pop().toLowerCase();
    return extensions[ext] || null;
  }

  showPreview(data) {
    this.previewArea.style.display = "block";
    this.previewContent.textContent = typeof data === "string"
      ? data.substring(0, 1000)
      : JSON.stringify(data, null, 2);
  }

  async handleFillFromFile() {
    if (!this.parsedFileData) {
      this.showMessage("请先上传文件", "error");
      return;
    }

    if (this.detectedForms.length === 0) {
      this.showMessage("页面未检测到表单", "error");
      return;
    }

    this.setLoading(true);

    try {
      const currentForm = this.getCurrentForm();
      await chrome.tabs.sendMessage(this.currentTab.id, {
        type: "FILL_FORM",
        formId: currentForm.id,
        content: this.parsedFileData,
        isFileData: true
      });

      this.showStatus("success", "文件数据已填充！");
      this.showMessage("填充完成！", "success");
    } catch (error) {
      console.error("Fill from file error:", error);
      this.showStatus("error", error.message);
    } finally {
      this.setLoading(false);
    }
  }

  async handleFillFromDialog() {
    console.log("[Popup] 🗣️ 从对话填充按钮被点击");
    console.log("[Popup] 📋 当前检测到的表单数量:", this.detectedForms.length);
    console.log("[Popup] 📋 detectedForms:", this.detectedForms);

    const dialogContent = this.dialogInput.value.trim();
    console.log("[Popup] 📝 对话内容:", dialogContent ? `"${dialogContent.substring(0, 50)}..."` : "(空)");

    if (!dialogContent) {
      console.log("[Popup] ❌ 对话内容为空");
      this.showMessage("请先输入对话内容", "error");
      return;
    }

    if (this.detectedForms.length === 0) {
      console.log("[Popup] ❌ 没有检测到表单，无法填充");
      console.log("[Popup] 💡 提示: 请检查 content script 是否正确注入，或页面是否有表单元素");
      this.showMessage("页面未检测到表单", "error");
      return;
    }

    this.setLoading(true);
    console.log("[Popup] ⏳ 开始处理...");

    try {
      // 第一步：解析出字段
      const currentForm = this.getCurrentForm();
      const formFields = currentForm.fields;
      const fieldNames = formFields.map(field => field.name).join(", ");
      console.log("[Popup] 📋 表单字段:", fieldNames);

      // 第二步：根据字段生成格式要求提示词
      const formatPrompt = this.generateFormatPrompt(formFields, dialogContent);
      console.log("[Popup] 📤 生成的提示词:", formatPrompt.substring(0, 200) + "...");

      // 第三步：把用户输入与格式要求提示词发到AI要求返回格式
      console.log("[Popup] 🤖 发送 AI 请求...");
      console.log("[Popup] 🔧 AI 配置:", {
        provider: this.aiConfig.provider,
        model: this.aiConfig.model,
        hasApiKey: !!this.aiConfig.apiKey
      });

      const response = await chrome.runtime.sendMessage({
        type: "GENERATE_CONTENT",
        prompt: formatPrompt,
        options: {
          provider: this.aiConfig.provider,
          apiKey: this.aiConfig.apiKey,
          model: this.aiConfig.model,
          temperature: this.aiConfig.temperature || 0.7
        }
      });

      console.log("[Popup] 📥 AI 响应:", response);

      if (!response.success) {
        throw new Error(response.error || "AI生成失败");
      }

      // 第四步：解析返回，赋值
      const aiContent = response.content;
      console.log("[Popup] 📝 AI 返回内容:", aiContent);

      // 第五步：将 AI 返回的 JSON 存储到 localStorage
      await this.saveFormDataToStorage(aiContent);

      console.log("[Popup] 📤 发送 FILL_FORM 消息...");

      await chrome.tabs.sendMessage(this.currentTab.id, {
        type: "FILL_FORM",
        formId: currentForm.id,
        content: aiContent,
        isFileData: false
      });

      console.log("[Popup] ✅ 填充完成");
      this.showStatus("success", "对话内容已填充！");
      this.showMessage("填充完成！", "success");
    } catch (error) {
      console.error("[Popup] ❌ 从对话填充失败:", error);
      this.showStatus("error", error.message);
    } finally {
      this.setLoading(false);
    }
  }

  // 生成格式要求提示词
  generateFormatPrompt(fields, userInput) {
    // 生成空的 JSON 模板（使用元素 id 作为键名）
    const jsonTemplate = {};
    fields.forEach(field => {
      const fieldId = field.element?.id || field.name;
      jsonTemplate[fieldId] = "";
    });
    const jsonTemplateStr = JSON.stringify(jsonTemplate, null, 2);

    // 生成字段说明（包含语义别名）
    const fieldMapping = fields.map(field => {
      const fieldId = field.element?.id || field.name;
      const label = field.label || field.name;
      const aliases = this.getFieldAliases(fieldId, label, field.type);
      return `  "${fieldId}": ${label} (${field.type}) - 可能的表述: ${aliases}`;
    }).join("\n");

    // 生成提示词
    const prompt = `你是一个智能表单填充助手，擅长从自然语言中提取信息并填充表单。

【任务】：分析用户输入的内容，智能识别并提取信息，填充到对应的表单字段中。

【JSON 模板】：
${jsonTemplateStr}

【字段说明】（字段ID: 字段含义 - 用户可能的表述方式）：
${fieldMapping}

【用户输入】：
${userInput}

【填充规则】：
1. 智能识别：用户可能不会明确说"用户名是xxx"，而是直接说名字，你需要根据上下文判断
2. 格式识别：
   - 手机号：11位数字，通常以1开头
   - 邮箱：包含@符号的字符串
   - 密码：如果用户没提供，保持空字符串
3. 语义理解：
   - "我叫张三" → 姓名/用户名字段
   - "电话18012345678" 或直接写手机号 → 电话字段
   - "邮箱xxx@qq.com" 或直接写邮箱 → 邮箱字段
4. 只返回 JSON，不要有任何解释文字
5. 未提供的信息保持空字符串 ""

请返回填充后的 JSON：`;

    return prompt;
  }

  // 获取字段的语义别名（结合缓存的字段信息动态生成）
  getFieldAliases(fieldId, label, type) {
    // 基础别名映射
    const baseAliasMap = {
      // 姓名相关
      'username': ['用户名', '姓名', '名字', '昵称', '账号', '登录名'],
      'name': ['姓名', '名字', '用户名', '昵称', '称呼'],
      'fullname': ['全名', '姓名', '名字', '真实姓名'],
      'nickname': ['昵称', '用户名', '名字', '别名'],
      'contact-name': ['联系人', '姓名', '名字', '联系人姓名'],

      // 联系方式
      'email': ['邮箱', '电子邮件', '邮件地址', 'Email', '电邮'],
      'contact-email': ['联系邮箱', '邮箱', '电子邮件', 'Email'],
      'phone': ['手机号', '电话', '联系电话', '手机', '电话号码'],
      'tel': ['电话', '手机号', '联系方式', '联系电话'],
      'mobile': ['手机', '手机号', '电话', '移动电话'],

      // 密码
      'password': ['密码', '口令', '登录密码'],
      'confirm-password': ['确认密码', '重复密码', '再次输入密码'],

      // 地址
      'address': ['地址', '详细地址', '住址', '所在地', '通讯地址'],
      'city': ['城市', '所在城市', '城市名'],
      'province': ['省份', '所在省', '省'],

      // 其他
      'company': ['公司', '单位', '公司名称', '企业'],
      'title': ['标题', '主题', '题目'],
      'subject': ['主题', '标题', '邮件主题'],
      'message': ['留言', '消息', '内容', '消息内容', '留言内容'],
      'description': ['描述', '说明', '备注', '详细描述']
    };

    // 收集所有可能的别名
    const aliases = new Set();
    const lowerFieldId = fieldId.toLowerCase();
    const lowerLabel = (label || '').toLowerCase().replace(/[：:]/g, '');

    // 1. 添加 label 本身作为别名
    if (label) {
      aliases.add(label.replace(/[：:]/g, '').trim());
    }

    // 2. 从基础映射中查找（精确匹配）
    if (baseAliasMap[lowerFieldId]) {
      baseAliasMap[lowerFieldId].forEach(a => aliases.add(a));
    }

    // 3. 模糊匹配 fieldId
    for (const [key, values] of Object.entries(baseAliasMap)) {
      if (lowerFieldId.includes(key) || key.includes(lowerFieldId)) {
        values.forEach(a => aliases.add(a));
      }
    }

    // 4. 检查 label 是否包含已知关键词
    for (const [key, values] of Object.entries(baseAliasMap)) {
      if (lowerLabel.includes(key) || values.some(v => lowerLabel.includes(v.toLowerCase()))) {
        values.forEach(a => aliases.add(a));
      }
    }

    // 5. 根据字段类型添加通用别名
    const typeAliases = {
      'email': ['邮箱', '电子邮件', 'Email'],
      'tel': ['电话', '手机号', '联系电话'],
      'password': ['密码', '口令'],
      'textarea': ['详细内容', '描述', '备注'],
      'select': ['选择', '下拉选择']
    };

    if (typeAliases[type]) {
      typeAliases[type].forEach(a => aliases.add(a));
    }

    // 6. 从缓存的历史字段中学习（如果有相似字段）
    if (this.cachedFieldAliases && this.cachedFieldAliases[lowerFieldId]) {
      this.cachedFieldAliases[lowerFieldId].forEach(a => aliases.add(a));
    }

    // 转换为字符串
    return aliases.size > 0 ? Array.from(aliases).join('、') : label || fieldId;
  }

  // 从存储的表单数据中学习字段别名
  async learnFieldAliasesFromStorage() {
    try {
      const result = await chrome.storage.local.get(["savedFormData"]);
      const savedFormData = result.savedFormData || {};

      this.cachedFieldAliases = {};

      // 遍历所有保存的表单数据
      for (const [key, formData] of Object.entries(savedFormData)) {
        if (formData.fields) {
          formData.fields.forEach(field => {
            const fieldId = (field.id || field.name || '').toLowerCase();
            const label = (field.label || '').replace(/[：:]/g, '').trim();

            if (!this.cachedFieldAliases[fieldId]) {
              this.cachedFieldAliases[fieldId] = new Set();
            }

            // 添加 label 作为别名
            if (label) {
              this.cachedFieldAliases[fieldId].add(label);
            }

            // 添加 name 作为别名
            if (field.name && field.name !== fieldId) {
              this.cachedFieldAliases[fieldId].add(field.name);
            }
          });
        }
      }

      console.log("[Popup] 📚 从存储中学习到的字段别名:", this.cachedFieldAliases);
    } catch (error) {
      console.error("[Popup] ❌ 学习字段别名失败:", error);
      this.cachedFieldAliases = {};
    }
  }

  handleClearDialog() {
    this.dialogInput.value = "";
    this.showMessage("对话内容已清空", "info");
  }

  // 将 AI 返回的表单数据存储到 localStorage
  async saveFormDataToStorage(aiContent) {
    try {
      // 解析 JSON
      const jsonMatch = aiContent.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        console.log("[Popup] ⚠️ AI 返回内容不是有效的 JSON，跳过存储");
        return;
      }

      const formData = JSON.parse(jsonMatch[0]);
      console.log("[Popup] 📦 解析后的表单数据:", formData);

      // 获取当前页面 URL 作为存储键
      const urlPath = this.getUrlPath(this.currentTab.url);
      const storageKey = `formData_${urlPath}`;

      // 构建存储结构
      const storageData = {
        url: urlPath,
        formId: this.detectedForms[0].id,
        data: formData,  // 键名为元素 id，值为填充内容
        timestamp: Date.now(),
        fields: this.detectedForms[0].fields.map(f => ({
          id: f.element?.id || f.name,
          name: f.name,
          label: f.label,
          type: f.type
        }))
      };

      // 存储到 chrome.storage.local
      const result = await chrome.storage.local.get(["savedFormData"]);
      const savedFormData = result.savedFormData || {};
      savedFormData[storageKey] = storageData;

      await chrome.storage.local.set({ savedFormData });
      console.log("[Popup] ✅ 表单数据已存储到 localStorage:", storageKey);
      console.log("[Popup] 📋 存储的数据结构:", storageData);

    } catch (error) {
      console.error("[Popup] ❌ 存储表单数据失败:", error);
    }
  }

  // 生成并保存空的 JSON 模板到 localStorage
  async saveFormTemplateToStorage(fields) {
    try {
      const urlPath = this.getUrlPath(this.currentTab.url);
      const storageKey = `formTemplate_${urlPath}`;

      // 生成空的 JSON 模板
      const jsonTemplate = {};
      fields.forEach(field => {
        const fieldId = field.element?.id || field.name;
        jsonTemplate[fieldId] = "";
      });

      // 构建存储结构
      const templateData = {
        url: urlPath,
        formId: this.detectedForms[0].id,
        template: jsonTemplate,
        timestamp: Date.now(),
        fields: fields.map(f => ({
          id: f.element?.id || f.name,
          name: f.name,
          label: f.label,
          type: f.type
        }))
      };

      // 存储到 chrome.storage.local
      const result = await chrome.storage.local.get(["formTemplates"]);
      const formTemplates = result.formTemplates || {};
      formTemplates[storageKey] = templateData;

      await chrome.storage.local.set({ formTemplates });
      console.log("[Popup] ✅ 表单模板已存储:", storageKey);
      console.log("[Popup] 📋 模板结构:", templateData);

      return jsonTemplate;
    } catch (error) {
      console.error("[Popup] ❌ 存储表单模板失败:", error);
      return null;
    }
  }

  // 从 localStorage 获取已保存的表单模板
  async getFormTemplateFromStorage() {
    try {
      const urlPath = this.getUrlPath(this.currentTab.url);
      const storageKey = `formTemplate_${urlPath}`;

      const result = await chrome.storage.local.get(["formTemplates"]);
      const formTemplates = result.formTemplates || {};

      if (formTemplates[storageKey]) {
        console.log("[Popup] 📦 从缓存加载表单模板:", storageKey);
        return formTemplates[storageKey].template;
      }
      return null;
    } catch (error) {
      console.error("[Popup] ❌ 获取表单模板失败:", error);
      return null;
    }
  }

  async fillFormWithContent(content) {
    try {
      const response = await chrome.tabs.sendMessage(this.currentTab.id, {
        type: "FILL_FORM",
        formId: this.detectedForms[0].id,
        content,
        isFileData: false
      });

      if (response.success) {
        this.showMessage(`成功填充 ${response.filledCount}/${response.totalCount} 个字段`, "success");
      } else {
        throw new Error(response.error || "填充失败");
      }
    } catch (error) {
      console.error("Fill error:", error);
      throw error;
    }
  }

  setLoading(loading) {
    this.generateBtn.disabled = loading;
    this.fillFromFileBtn.disabled = loading;
    this.generateBtn.innerHTML = loading
      ? `<span class="loading-spinner"></span><span>${chrome.i18n.getMessage("generating") || "生成中..."}</span>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg><span>${chrome.i18n.getMessage("generateContent") || "生成并填充"}</span>`;
  }

  showStatus(type, message) {
    this.statusSection.style.display = "block";
    this.statusContent.className = `status-content status-${type}`;
    this.statusContent.textContent = message;
  }

  showMessage(message, type = "info") {
    const existingMessages = this.messageContainer.querySelectorAll(`.message-${type}`);
    existingMessages.forEach(el => el.remove());

    const messageElement = document.createElement("div");
    messageElement.className = `message message-${type}`;
    messageElement.textContent = message;

    this.messageContainer.appendChild(messageElement);

    setTimeout(() => {
      messageElement.style.animation = "fadeOut 0.3s ease-out forwards";
      setTimeout(() => messageElement.remove(), 300);
    }, 3000);
  }

  disableUI() {
    this.generateBtn.disabled = true;
    this.dropArea.style.opacity = "0.5";
    this.dropArea.style.pointerEvents = "none";
  }

  handleSettingsClick() {
    chrome.runtime.openOptionsPage().catch((error) => {
      console.error("Failed to open options page:", error);
      this.showMessage("打开设置页面失败", "error");
    });
  }

  // 在新标签页中打开 popup
  handleOpenInTab() {
    const popupUrl = chrome.runtime.getURL("popup/popup.html");
    chrome.tabs.create({ url: popupUrl });
  }

  // 关闭侧边栏/窗口
  handleClose() {
    // 停止剪贴板轮询
    if (this.clipboardInterval) {
      clearInterval(this.clipboardInterval);
    }

    // 关闭窗口
    window.close();
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new PopupManager();
});
