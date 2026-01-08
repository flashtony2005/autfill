chrome.runtime.onInstalled.addListener(() => {
  console.log("AI Form Autofill extension installed");

  chrome.storage.local.get(["aiConfig"], (result) => {
    if (!result.aiConfig) {
      chrome.storage.local.set({
        aiConfig: {
          provider: "openai",
          apiKey: "",
          model: "",
          temperature: 0.7,
          maxTokens: 1000
        }
      });
    }
  });

  // 设置侧边栏行为：点击扩展图标时打开侧边栏
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "GENERATE_CONTENT") {
    generateContent(message.prompt, message.options)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (message.type === "ANALYZE_FORM") {
    analyzeFormWithAI(message.html, message.options)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (message.type === "ANALYZE_FORM_WITH_URL") {
    analyzeFormWithUrlAndAI(message.url, message.html, message.options)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }

  if (message.type === "VALIDATE_API_KEY") {
    validateApiKey(message.provider, message.apiKey)
      .then(result => sendResponse(result))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true;
  }
});

async function generateContent(prompt, options) {
  const { provider, apiKey, model, temperature } = options;

  const providerConfigs = {
    openai: {
      baseUrl: "https://api.openai.com/v1",
      model: model || "gpt-3.5-turbo"
    },
    claude: {
      baseUrl: "https://api.anthropic.com/v1",
      model: model || "claude-3-sonnet-20240229"
    },
    gemini: {
      baseUrl: "https://generativelanguage.googleapis.com/v1beta",
      model: model || "gemini-pro"
    },
    deepseek: {
      baseUrl: "https://api.deepseek.com/v1",
      model: model || "deepseek-chat"
    },
    glm: {
      baseUrl: "https://open.bigmodel.cn/api/paas/v4",
      model: model || "glm-4"
    },
    mcp: {
      baseUrl: "https://api.mcp.ai/v1",
      model: model || "mcp-chat"
    }
  };

  const config = providerConfigs[provider] || providerConfigs.openai;
  let url = `${config.baseUrl}/${getEndpoint(provider)}`;

  if (provider === "gemini") {
    url += `?key=${apiKey}`;
  }

  const headers = {
    "Content-Type": "application/json",
    ...getAuthHeaders(provider, apiKey)
  };

  const body = getRequestBody(provider, prompt, config.model, temperature);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `API request failed: ${response.status}`);
    }

    const data = await response.json();
    const content = extractContent(data, provider);

    return { success: true, content };
  } catch (error) {
    console.error("Content generation failed:", error);
    return { success: false, error: error.message };
  }
}

function getEndpoint(provider) {
  const endpoints = {
    openai: "chat/completions",
    claude: "messages",
    gemini: `models/${"gemini-pro"}:generateContent`,
    deepseek: "chat/completions",
    glm: "chat/completions",
    mcp: "chat/completions"
  };
  return endpoints[provider] || "chat/completions";
}

function getAuthHeaders(provider, apiKey) {
  const headers = {};

  switch (provider) {
    case "openai":
    case "deepseek":
    case "glm":
      headers["Authorization"] = `Bearer ${apiKey}`;
      break;
    case "claude":
      headers["x-api-key"] = apiKey;
      headers["anthropic-version"] = "2023-06-01";
      break;
    case "gemini":
      break;
  }

  return headers;
}

function getRequestBody(provider, prompt, model, temperature) {
  switch (provider) {
    case "openai":
    case "deepseek":
    case "glm":
      return {
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: temperature || 0.7
      };
    case "claude":
      return {
        model,
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }]
      };
    case "gemini":
      return {
        contents: [{ parts: [{ text: prompt }] }]
      };
    default:
      return {
        model,
        messages: [{ role: "user", content: prompt }]
      };
  }
}

function extractContent(data, provider) {
  switch (provider) {
    case "openai":
    case "deepseek":
    case "glm":
      return data.choices[0].message.content;
    case "claude":
      return data.content[0].text;
    case "gemini":
      return data.candidates[0].content.parts[0].text;
    default:
      return data.choices[0].message.content;
  }
}

async function validateApiKey(provider, apiKey) {
  const providerConfigs = {
    openai: { url: "https://api.openai.com/v1/models", headers: { Authorization: `Bearer ${apiKey}` } },
    claude: {
      url: "https://api.anthropic.com/v1/messages",
      headers: { "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      method: "HEAD"
    },
    deepseek: { url: "https://api.deepseek.com/v1/models", headers: { Authorization: `Bearer ${apiKey}` }, method: "GET" },
    glm: { url: "https://open.bigmodel.cn/api/paas/v4/models", headers: { Authorization: `Bearer ${apiKey}` } },
    gemini: {
      url: `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`,
      method: "GET"
    },
    mcp: { url: "https://api.mcp.ai/v1/models", headers: { Authorization: `Bearer ${apiKey}` }, method: "GET" }
  };

  const config = providerConfigs[provider];
  if (!config) {
    return { valid: false, error: "Unknown provider" };
  }

  try {
    const response = await fetch(config.url, {
      method: config.method || "POST",
      headers: config.headers || {}
    });
    return { valid: response.ok };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

chrome.action.onClicked.addListener(async (tab) => {
  if (tab.url.startsWith("chrome://") || tab.url.startsWith("about:")) {
    return;
  }

  chrome.scripting.executeScript({
    target: { tabId: tab.id },
    files: ["content/form-detector.js", "content/content-injector.js", "content/content.js"]
  }).then(() => {
    chrome.tabs.sendMessage(tab.id, { type: "DETECT_FORMS" }, (response) => {
      if (chrome.runtime.lastError) {
        return;
      }
    });
  }).catch(error => {
    console.error("Failed to inject script:", error);
  });
});

async function analyzeFormWithAI(html, options) {
  const prompt = `
You are an expert web scraper and HTML analyzer.
Analyze the following HTML snippet and identify all form fields (inputs, textareas, selects, or custom div inputs).
For each field, provide:
1. "name": A logical name for the field
2. "label": The visible label text associated with it
3. "type": The field type (text, email, password, select, checkbox, radio, textarea, etc.)
4. "selector": A unique CSS selector to find this element. Prefer ID, then Name, then Class/Attribute combinations.

HTML Snippet:
${html}

Return ONLY a JSON object with a "fields" array. Example:
{
  "fields": [
    { "name": "username", "label": "Username", "type": "text", "selector": "#user-login" },
    { "name": "submit", "label": "Login", "type": "button", "selector": "button.submit-btn" }
  ]
}
`;

  const result = await generateContent(prompt, options);
  
  if (!result.success) {
    throw new Error(result.error);
  }
  
  try {
    // Extract JSON from response
    const jsonMatch = result.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return { success: true, data: JSON.parse(jsonMatch[0]) };
    } else {
      throw new Error("Failed to parse AI response as JSON");
    }
  } catch (e) {
    return { success: false, error: "AI response parsing failed: " + e.message };
  }
}

// 新增：带 URL 的 AI 表单解析
async function analyzeFormWithUrlAndAI(url, html, options) {
  console.log("[Background] 🤖 开始 AI 解析表单，URL:", url);
  
  const prompt = `
请解析页面所有 form 的所有字段，返回 getElementById 的值。

页面 URL: ${url}

HTML 内容:
${html}

请分析上述 HTML 内容，识别所有表单及其字段。对于每个字段，请提供：
1. "id": 元素的 id 属性值（用于 document.getElementById）
2. "name": 字段的 name 属性或逻辑名称
3. "label": 字段的可见标签文本
4. "type": 字段类型（text, email, password, select, checkbox, radio, textarea 等）
5. "selector": CSS 选择器（优先使用 #id，其次是 [name="xxx"]）

请严格按照以下 JSON 格式返回，不要包含任何其他文本：
{
  "url": "页面URL",
  "forms": [
    {
      "formId": "表单的id或自动生成的标识",
      "fields": [
        {
          "id": "username",
          "name": "username", 
          "label": "用户名",
          "type": "text",
          "selector": "#username"
        }
      ]
    }
  ]
}
`;

  const result = await generateContent(prompt, options);
  
  if (!result.success) {
    console.error("[Background] ❌ AI 生成失败:", result.error);
    throw new Error(result.error);
  }
  
  console.log("[Background] 📥 AI 返回内容:", result.content);
  
  try {
    // Extract JSON from response
    const jsonMatch = result.content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      console.log("[Background] ✅ AI 解析成功:", parsed);
      
      // 转换为兼容格式
      const fields = [];
      if (parsed.forms && Array.isArray(parsed.forms)) {
        parsed.forms.forEach(form => {
          if (form.fields && Array.isArray(form.fields)) {
            form.fields.forEach(field => {
              fields.push({
                id: field.id,
                name: field.name || field.id,
                label: field.label,
                type: field.type,
                selector: field.selector || (field.id ? `#${field.id}` : `[name="${field.name}"]`)
              });
            });
          }
        });
      }
      
      return { 
        success: true, 
        data: { 
          url,
          fields,
          rawData: parsed
        } 
      };
    } else {
      throw new Error("Failed to parse AI response as JSON");
    }
  } catch (e) {
    console.error("[Background] ❌ JSON 解析失败:", e);
    return { success: false, error: "AI response parsing failed: " + e.message };
  }
}
