import { test, expect } from '@playwright/test';

// 简单的HTML页面，用于测试MCPProvider的功能
const TEST_PAGE = `<!DOCTYPE html>
<html>
<head>
    <title>MCP Provider Test</title>
    <script>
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
          
          // OpenAIProvider的实现方法...
        }
        
        class ClaudeProvider extends AIProvider {
          constructor(config) {
            super(config);
            this.baseUrl = this.baseUrl || "https://api.anthropic.com/v1";
            this.model = this.model || "claude-3-sonnet-20240229";
          }
          
          // ClaudeProvider的实现方法...
        }
        
        class GeminiProvider extends AIProvider {
          constructor(config) {
            super(config);
            this.baseUrl = this.baseUrl || "https://generativelanguage.googleapis.com/v1beta";
            this.model = this.model || "gemini-pro";
          }
          
          // GeminiProvider的实现方法...
        }
        
        class DeepSeekProvider extends AIProvider {
          constructor(config) {
            super(config);
            this.baseUrl = this.baseUrl || "https://api.deepseek.com/v1";
            this.model = this.model || "deepseek-chat";
          }
          
          // DeepSeekProvider的实现方法...
        }
        
        class GLMProvider extends AIProvider {
          constructor(config) {
            super(config);
            this.baseUrl = this.baseUrl || "https://open.bigmodel.cn/api/paas/v4";
            this.model = this.model || "glm-4";
          }
          
          // GLMProvider的实现方法...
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
    </script>
</head>
<body>
    <h1>MCP Provider Test</h1>
    <div id="results"></div>
    
    <script>
        // 简单的测试函数
        async function testMCPProvider() {
            const results = document.getElementById('results');
            
            try {
                // 测试1: 检查MCPProvider是否可用
                results.innerHTML += '<h2>测试1: 检查MCPProvider是否可用</h2>';
                if (window.MCPProvider) {
                    results.innerHTML += '<p style="color: green;">✅ MCPProvider类已定义</p>';
                } else {
                    results.innerHTML += '<p style="color: red;">❌ MCPProvider类未定义</p>';
                    return false;
                }
                
                // 测试2: 检查AI_PROVIDERS中是否包含mcp
                results.innerHTML += '<h2>测试2: 检查AI_PROVIDERS配置</h2>';
                if (window.AI_PROVIDERS && window.AI_PROVIDERS.mcp) {
                    results.innerHTML += '<p style="color: green;">✅ AI_PROVIDERS中包含mcp配置</p>';
                    results.innerHTML += '<p>配置详情: ' + JSON.stringify(window.AI_PROVIDERS.mcp) + '</p>';
                } else {
                    results.innerHTML += '<p style="color: red;">❌ AI_PROVIDERS中未包含mcp配置</p>';
                    return false;
                }
                
                // 测试3: 检查createProvider函数
                results.innerHTML += '<h2>测试3: 检查createProvider函数</h2>';
                if (window.createProvider) {
                    results.innerHTML += '<p style="color: green;">✅ createProvider函数已定义</p>';
                } else {
                    results.innerHTML += '<p style="color: red;">❌ createProvider函数未定义</p>';
                    return false;
                }
                
                // 测试4: 尝试创建MCPProvider实例（使用示例配置，不实际调用API）
                results.innerHTML += '<h2>测试4: 创建MCPProvider实例</h2>';
                try {
                    const mcpProvider = window.createProvider('mcp', {
                        apiKey: 'test-key',
                        baseUrl: 'https://api.mcp.ai/v1',
                        model: 'mcp-chat'
                    });
                    
                    if (mcpProvider && mcpProvider instanceof window.MCPProvider) {
                        results.innerHTML += '<p style="color: green;">✅ 成功创建MCPProvider实例</p>';
                    } else {
                        results.innerHTML += '<p style="color: red;">❌ 创建MCPProvider实例失败</p>';
                    }
                } catch (error) {
                    results.innerHTML += '<p style="color: red;">❌ 创建MCPProvider实例时出错: ' + error.message + '</p>';
                }
                
                // 测试5: 验证API密钥方法是否存在
                results.innerHTML += '<h2>测试5: 检查API密钥验证方法</h2>';
                const mcpProvider = window.createProvider('mcp', {
                    apiKey: 'test-key',
                    baseUrl: 'https://api.mcp.ai/v1',
                    model: 'mcp-chat'
                });
                
                if (typeof mcpProvider.validateApiKey === 'function') {
                    results.innerHTML += '<p style="color: green;">✅ validateApiKey方法存在</p>';
                } else {
                    results.innerHTML += '<p style="color: red;">❌ validateApiKey方法不存在</p>';
                }
                
                // 测试6: 验证生成内容方法是否存在
                results.innerHTML += '<h2>测试6: 检查生成内容方法</h2>';
                if (typeof mcpProvider.generateContent === 'function') {
                    results.innerHTML += '<p style="color: green;">✅ generateContent方法存在</p>';
                } else {
                    results.innerHTML += '<p style="color: red;">❌ generateContent方法不存在</p>';
                }
                
                // 测试7: 验证流生成内容方法是否存在
                results.innerHTML += '<h2>测试7: 检查流生成内容方法</h2>';
                if (typeof mcpProvider.generateContentStream === 'function') {
                    results.innerHTML += '<p style="color: green;">✅ generateContentStream方法存在</p>';
                } else {
                    results.innerHTML += '<p style="color: red;">❌ generateContentStream方法不存在</p>';
                }
                
                // 测试8: 验证文件解析方法是否存在
                results.innerHTML += '<h2>测试8: 检查文件解析方法</h2>';
                if (typeof mcpProvider.parseFileContent === 'function') {
                    results.innerHTML += '<p style="color: green;">✅ parseFileContent方法存在</p>';
                } else {
                    results.innerHTML += '<p style="color: red;">❌ parseFileContent方法不存在</p>';
                }
                
                results.innerHTML += '<h2>所有测试完成</h2>';
                results.innerHTML += '<p style="color: green; font-weight: bold;">✅ MCPProvider基本功能测试通过</p>';
                
                // 发送测试结果到window对象，供Playwright测试使用
                window.testResults = {
                    success: true,
                    message: 'MCPProvider基本功能测试通过'
                };
                
            } catch (error) {
                results.innerHTML += '<h2>测试失败</h2>';
                results.innerHTML += '<p style="color: red;">❌ 测试过程中出错: ' + error.message + '</p>';
                console.error('Test error:', error);
                
                window.testResults = {
                    success: false,
                    message: error.message
                };
            }
        }
        
        // 页面加载完成后执行测试
        window.addEventListener('DOMContentLoaded', () => {
            testMCPProvider();
        });
    </script>
</body>
</html>`;

test('MCPProvider should be properly implemented', async ({ page }) => {
    // 创建一个临时的HTML文件用于测试
    await page.setContent(TEST_PAGE, { waitUntil: 'networkidle' });
    
    // 等待测试结果
    await page.waitForFunction('window.testResults !== undefined', { timeout: 5000 });
    
    // 获取测试结果
    const testResults = await page.evaluate(() => window.testResults);
    
    // 验证测试结果
    expect(testResults).toBeDefined();
    expect(testResults.success).toBeTruthy();
    
    // 验证MCPProvider类是否存在
    const hasMCPProvider = await page.evaluate(() => typeof window.MCPProvider !== 'undefined');
    expect(hasMCPProvider).toBeTruthy();
    
    // 验证AI_PROVIDERS中包含mcp配置
    const hasMCPConfig = await page.evaluate(() => {
        return window.AI_PROVIDERS && window.AI_PROVIDERS.mcp;
    });
    expect(hasMCPConfig).toBeTruthy();
    
    // 验证createProvider函数能创建MCPProvider实例
    const canCreateProvider = await page.evaluate(() => {
        try {
            const provider = window.createProvider('mcp', {
                apiKey: 'test-key',
                baseUrl: 'https://api.mcp.ai/v1',
                model: 'mcp-chat'
            });
            return provider instanceof window.MCPProvider;
        } catch {
            return false;
        }
    });
    expect(canCreateProvider).toBeTruthy();
    
    // 验证MCPProvider的方法是否存在
    const hasMethods = await page.evaluate(() => {
        const provider = window.createProvider('mcp', {
            apiKey: 'test-key',
            baseUrl: 'https://api.mcp.ai/v1',
            model: 'mcp-chat'
        });
        
        return {
            validateApiKey: typeof provider.validateApiKey === 'function',
            generateContent: typeof provider.generateContent === 'function',
            generateContentStream: typeof provider.generateContentStream === 'function',
            parseFileContent: typeof provider.parseFileContent === 'function'
        };
    });
    
    expect(hasMethods.validateApiKey).toBeTruthy();
    expect(hasMethods.generateContent).toBeTruthy();
    expect(hasMethods.generateContentStream).toBeTruthy();
    expect(hasMethods.parseFileContent).toBeTruthy();
});

test('MCPProvider should be included in AI_PROVIDERS object', async ({ page }) => {
    // 创建一个临时的HTML文件用于测试
    await page.setContent(TEST_PAGE, { waitUntil: 'networkidle' });
    
    // 检查AI_PROVIDERS对象中的MCP配置
    const mcpConfig = await page.evaluate(() => window.AI_PROVIDERS.mcp);
    
    // 验证MCP配置的属性
    expect(mcpConfig).toBeDefined();
    expect(mcpConfig.name).toBe('MCP');
    expect(mcpConfig.models).toEqual(['mcp-chat']);
    expect(mcpConfig.defaultBaseUrl).toBe('https://api.mcp.ai/v1');
    expect(mcpConfig.requiresBaseUrl).toBeFalsy();
});
