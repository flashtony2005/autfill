class AIProvider {
  constructor(config) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl;
    this.model = config.model;
  }

  async generateContent(prompt) {
    throw new Error("Subclass must implement generateContent method");
  }

  async generateContentStream(prompt, signal) {
    throw new Error("Subclass must implement generateContentStream method");
  }

  async parseFileContent(fileData, format) {
    throw new Error("Subclass must implement parseFileContent method");
  }

  async validateApiKey() {
    throw new Error("Subclass must implement validateApiKey method");
  }

  async callAPI(endpoint, options) {
    try {
      const response = await fetch(`${this.baseUrl}${endpoint}`, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...options.headers
        }
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || `API request failed with status ${response.status}`);
      }
      return data;
    } catch (error) {
      console.error("API call failed:", error);
      throw error;
    }
  }
}

class OpenAIProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.baseUrl = this.baseUrl || "https://api.openai.com/v1";
    this.model = this.model || "gpt-3.5-turbo";
  }

  async generateContent(prompt) {
    const data = await this.callAPI("/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7
      })
    });
    return data.choices[0].message.content;
  }

  async generateContentStream(prompt, signal) {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        stream: true
      }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "OpenAI stream request failed");
    }

    return response.body;
  }

  async parseFileContent(fileData, format) {
    if (typeof window === "undefined" || !window.XLSX) {
      throw new Error("XLSX library not loaded");
    }

    let parsedData;
    if (format === "xlsx") {
      const workbook = await window.XLSX.read(fileData, { type: "array" });
      parsedData = {
        SheetNames: workbook.SheetNames,
        Sheets: workbook.Sheets
      };
    } else {
      throw new Error(`Unsupported file format: ${format}`);
    }

    return {
      type: format,
      content: parsedData,
      prompt: `Based on the following ${format} file content, generate form filling data: ${JSON.stringify(parsedData)}`
    };
  }

  async validateApiKey() {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        method: "GET",
        headers: { "Authorization": `Bearer ${this.apiKey}` }
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

class ClaudeProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.baseUrl = this.baseUrl || "https://api.anthropic.com/v1";
    this.model = this.model || "claude-3-sonnet-20240229";
  }

  async generateContent(prompt) {
    const data = await this.callAPI("/messages", {
      method: "POST",
      headers: {
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }]
      })
    });
    return data.content[0].text;
  }

  async generateContentStream(prompt, signal) {
    const response = await fetch(`${this.baseUrl}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": this.apiKey,
        "anthropic-version": "2023-06-01"
      },
      body: JSON.stringify({
        model: this.model,
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
        stream: true
      }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "Claude stream request failed");
    }

    return response.body;
  }

  async parseFileContent(fileData, format) {
    return {
      type: format,
      content: { message: "File parsing should be done in content script" },
      prompt: `Parse ${format} file content for form filling`
    };
  }

  async validateApiKey() {
    try {
      const response = await fetch(`${this.baseUrl}/messages`, {
        method: "HEAD",
        headers: {
          "x-api-key": this.apiKey,
          "anthropic-version": "2023-06-01"
        }
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

class GeminiProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.baseUrl = this.baseUrl || "https://generativelanguage.googleapis.com/v1beta";
    this.model = this.model || "gemini-pro";
  }

  async generateContent(prompt) {
    const apiKey = this.apiKey;
    const url = `${this.baseUrl}/models/${this.model}:generateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error?.message || "Gemini API request failed");
    }
    return data.candidates[0].content.parts[0].text;
  }

  async generateContentStream(prompt, signal) {
    const apiKey = this.apiKey;
    const url = `${this.baseUrl}/models/${this.model}:streamGenerateContent?key=${apiKey}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "Gemini stream request failed");
    }

    return response.body;
  }

  async parseFileContent(fileData, format) {
    return {
      type: format,
      content: { message: "File parsing should be done in content script" },
      prompt: `Parse ${format} file content for form filling`
    };
  }

  async validateApiKey() {
    try {
      const apiKey = this.apiKey;
      const response = await fetch(`${this.baseUrl}/models?key=${apiKey}`);
      return response.ok;
    } catch {
      return false;
    }
  }
}

class DeepSeekProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.baseUrl = this.baseUrl || "https://api.deepseek.com/v1";
    this.model = this.model || "deepseek-chat";
  }

  async generateContent(prompt) {
    const data = await this.callAPI("/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7
      })
    });
    return data.choices[0].message.content;
  }

  async generateContentStream(prompt, signal) {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        stream: true
      }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "DeepSeek stream request failed");
    }

    return response.body;
  }

  async parseFileContent(fileData, format) {
    return {
      type: format,
      content: { message: "File parsing should be done in content script" },
      prompt: `Parse ${format} file content for form filling`
    };
  }

  async validateApiKey() {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: { "Authorization": `Bearer ${this.apiKey}` }
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

class GLMProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.baseUrl = this.baseUrl || "https://open.bigmodel.cn/api/paas/v4";
    this.model = this.model || "glm-4";
  }

  async generateContent(prompt) {
    const data = await this.callAPI("/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7
      })
    });
    return data.choices[0].message.content;
  }

  async generateContentStream(prompt, signal) {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        stream: true
      }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "GLM stream request failed");
    }

    return response.body;
  }

  async parseFileContent(fileData, format) {
    return {
      type: format,
      content: { message: "File parsing should be done in content script" },
      prompt: `Parse ${format} file content for form filling`
    };
  }

  async validateApiKey() {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        headers: { "Authorization": `Bearer ${this.apiKey}` }
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

class MCPProvider extends AIProvider {
  constructor(config) {
    super(config);
    this.baseUrl = this.baseUrl || "https://api.mcp.ai/v1";
    this.model = this.model || "mcp-chat";
  }

  async generateContent(prompt) {
    const data = await this.callAPI("/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7
      })
    });
    return data.choices[0].message.content;
  }

  async generateContentStream(prompt, signal) {
    const response = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0.7,
        stream: true
      }),
      signal
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.error?.message || "MCP stream request failed");
    }

    return response.body;
  }

  async parseFileContent(fileData, format) {
    return {
      type: format,
      content: { message: "File parsing should be done in content script" },
      prompt: `Parse ${format} file content for form filling`
    };
  }

  async validateApiKey() {
    try {
      const response = await fetch(`${this.baseUrl}/models`, {
        method: "GET",
        headers: { "Authorization": `Bearer ${this.apiKey}` }
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

const AI_PROVIDERS = {
  openai: {
    name: "OpenAI",
    class: OpenAIProvider,
    models: ["gpt-3.5-turbo", "gpt-4", "gpt-4-turbo"],
    requiresBaseUrl: false,
    defaultBaseUrl: "https://api.openai.com/v1"
  },
  claude: {
    name: "Claude",
    class: ClaudeProvider,
    models: ["claude-3-sonnet-20240229", "claude-3-opus-20240229", "claude-3-haiku-20240307"],
    requiresBaseUrl: false,
    defaultBaseUrl: "https://api.anthropic.com/v1"
  },
  gemini: {
    name: "Gemini",
    class: GeminiProvider,
    models: ["gemini-pro", "gemini-1.5-pro", "gemini-1.5-flash"],
    requiresBaseUrl: false,
    defaultBaseUrl: "https://generativelanguage.googleapis.com/v1beta"
  },
  deepseek: {
    name: "DeepSeek",
    class: DeepSeekProvider,
    models: ["deepseek-chat"],
    requiresBaseUrl: false,
    defaultBaseUrl: "https://api.deepseek.com/v1"
  },
  glm: {
    name: "GLM",
    class: GLMProvider,
    models: ["glm-4", "glm-4v", "glm-3-turbo"],
    requiresBaseUrl: false,
    defaultBaseUrl: "https://open.bigmodel.cn/api/paas/v4"
  },
  mcp: {
    name: "MCP",
    class: MCPProvider,
    models: ["mcp-chat"],
    requiresBaseUrl: false,
    defaultBaseUrl: "https://api.mcp.ai/v1"
  }
};

function createProvider(providerType, config) {
  const providerInfo = AI_PROVIDERS[providerType];
  if (!providerInfo) {
    throw new Error(`Unknown provider type: ${providerType}`);
  }
  return new providerInfo.class(config);
}

// 暴露到全局作用域，供其他脚本使用
window.AIProvider = AIProvider;
window.OpenAIProvider = OpenAIProvider;
window.ClaudeProvider = ClaudeProvider;
window.GeminiProvider = GeminiProvider;
window.DeepSeekProvider = DeepSeekProvider;
window.GLMProvider = GLMProvider;
window.MCPProvider = MCPProvider;
window.AI_PROVIDERS = AI_PROVIDERS;
window.createProvider = createProvider;
