class OptionsManager {
  constructor() {
    this.models = {
      openai: ["gpt-3.5-turbo", "gpt-4", "gpt-4-turbo"],
      claude: ["claude-3-sonnet-20240229", "claude-3-opus-20240229", "claude-3-haiku-20240307"],
      gemini: ["gemini-pro", "gemini-1.5-pro", "gemini-1.5-flash"],
      deepseek: ["deepseek-chat"],
      glm: ["glm-4", "glm-4v", "glm-3-turbo"],
      mcp: ["mcp-chat"]
    };

    this.initElements();
    this.initEventListeners();
    this.loadSettings();
  }

  initElements() {
    this.aiProvider = document.getElementById("aiProvider");
    this.apiKey = document.getElementById("apiKey");
    this.validateBtn = document.getElementById("validateBtn");
    this.modelSelect = document.getElementById("modelSelect");
    this.temperature = document.getElementById("temperature");
    this.temperatureValue = document.getElementById("temperatureValue");
    this.maxTokens = document.getElementById("maxTokens");
    this.saveBtn = document.getElementById("saveBtn");
    this.messageContainer = document.getElementById("messageContainer");
    this.themeRadios = document.querySelectorAll('input[name="theme"]');
  }

  initEventListeners() {
    this.aiProvider.addEventListener("change", () => this.handleProviderChange());
    this.temperature.addEventListener("input", () => this.updateTemperatureDisplay());
    this.validateBtn.addEventListener("click", () => this.validateApiKey());
    this.saveBtn.addEventListener("click", () => this.saveSettings());
    this.themeRadios.forEach(radio => {
      radio.addEventListener("change", () => this.saveThemePreference());
    });
  }

  async loadSettings() {
    const result = await chrome.storage.local.get(["aiConfig", "theme"]);
    if (result.aiConfig) {
      this.aiProvider.value = result.aiConfig.provider || "openai";
      this.apiKey.value = result.aiConfig.apiKey || "";
      this.temperature.value = result.aiConfig.temperature || 0.7;
      this.maxTokens.value = result.aiConfig.maxTokens || 1000;
      this.updateTemperatureDisplay();

      if (result.aiConfig.model) {
        const modelOption = Array.from(this.modelSelect.options).find(
          opt => opt.value === result.aiConfig.model
        );
        if (modelOption) modelOption.selected = true;
      }
    }

    if (result.theme) {
      const themeRadio = document.querySelector(`input[name="theme"][value="${result.theme}"]`);
      if (themeRadio) themeRadio.checked = true;
    } else {
      const systemRadio = document.querySelector('input[name="theme"][value="system"]');
      if (systemRadio) systemRadio.checked = true;
    }

    this.handleProviderChange();
  }

  handleProviderChange() {
    const provider = this.aiProvider.value;
    const availableModels = this.models[provider] || [];

    this.modelSelect.innerHTML = '<option value="">使用默认模型</option>';
    availableModels.forEach(model => {
      const option = document.createElement("option");
      option.value = model;
      option.textContent = model;
      this.modelSelect.appendChild(option);
    });
  }

  updateTemperatureDisplay() {
    this.temperatureValue.textContent = this.temperature.value;
  }

  async validateApiKey() {
    const provider = this.aiProvider.value;
    const apiKey = this.apiKey.value.trim();

    if (!apiKey) {
      this.showMessage("请先输入 API 密钥", "error");
      return;
    }

    this.validateBtn.disabled = true;
    this.validateBtn.textContent = "验证中...";

    try {
      const response = await chrome.runtime.sendMessage({
        type: "VALIDATE_API_KEY",
        provider,
        apiKey
      });

      if (response.valid) {
        this.showMessage("API 密钥有效", "success");
      } else {
        this.showMessage(`验证失败：${response.error || "密钥无效"}`, "error");
      }
    } catch (error) {
      console.error("Validation error:", error);
      this.showMessage(`验证失败：${error.message}`, "error");
    } finally {
      this.validateBtn.disabled = false;
      this.validateBtn.textContent = chrome.i18n.getMessage("validateKey") || "验证密钥";
    }
  }

  async saveSettings() {
    const config = {
      provider: this.aiProvider.value,
      apiKey: this.apiKey.value.trim(),
      model: this.modelSelect.value || this.getDefaultModel(this.aiProvider.value),
      temperature: parseFloat(this.temperature.value),
      maxTokens: parseInt(this.maxTokens.value)
    };

    try {
      await chrome.storage.local.set({ aiConfig: config });
      this.showMessage("设置已保存", "success");
    } catch (error) {
      console.error("Save error:", error);
      this.showMessage(`保存失败：${error.message}`, "error");
    }
  }

  async saveThemePreference() {
    const theme = document.querySelector('input[name="theme"]:checked')?.value || "system";
    await chrome.storage.local.set({ theme });

    if (theme === "system") {
      document.documentElement.style.removeProperty("color-scheme");
    } else {
      document.documentElement.style.setProperty("color-scheme", theme);
    }
  }

  getDefaultModel(provider) {
    const defaults = {
      openai: "gpt-3.5-turbo",
      claude: "claude-3-sonnet-20240229",
      gemini: "gemini-pro",
      deepseek: "deepseek-chat",
      glm: "glm-4",
      mcp: "mcp-chat"
    };
    return defaults[provider] || "";
  }

  showMessage(message, type = "info") {
    const messageElement = document.createElement("div");
    messageElement.className = `message message-${type}`;
    messageElement.textContent = message;

    this.messageContainer.appendChild(messageElement);

    setTimeout(() => {
      messageElement.remove();
    }, 3000);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  new OptionsManager();
});
