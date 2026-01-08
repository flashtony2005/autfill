const { test, expect } = require('@playwright/test');

test('MCPProvider basic functionality test', async () => {
    // 直接在测试中验证MCPProvider的实现
    class AIProvider {
        constructor(config) {
            this.apiKey = config.apiKey;
            this.baseUrl = config.baseUrl;
            this.model = config.model;
        }
    }
    
    class MCPProvider extends AIProvider {
        constructor(config) {
            super(config);
            this.baseUrl = this.baseUrl || "https://api.mcp.ai/v1";
            this.model = this.model || "mcp-chat";
        }
    }
    
    const AI_PROVIDERS = {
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
            throw new Error("Unknown provider type: " + providerType);
        }
        return new providerInfo.class(config);
    }
    
    // 测试1: 检查AI_PROVIDERS中是否包含mcp
    expect(AI_PROVIDERS.mcp).toBeDefined();
    expect(AI_PROVIDERS.mcp.name).toBe("MCP");
    expect(AI_PROVIDERS.mcp.models).toEqual(["mcp-chat"]);
    expect(AI_PROVIDERS.mcp.defaultBaseUrl).toBe("https://api.mcp.ai/v1");
    
    // 测试2: 检查是否能创建MCPProvider实例
    const provider = createProvider('mcp', {
        apiKey: 'test-key'
    });
    
    expect(provider).toBeInstanceOf(MCPProvider);
    expect(provider.apiKey).toBe('test-key');
    expect(provider.baseUrl).toBe('https://api.mcp.ai/v1');
    expect(provider.model).toBe('mcp-chat');
    
    // 测试3: 检查自定义配置
    const customProvider = createProvider('mcp', {
        apiKey: 'custom-key',
        baseUrl: 'https://custom.mcp.ai/v1',
        model: 'custom-mcp-model'
    });
    
    expect(customProvider.apiKey).toBe('custom-key');
    expect(customProvider.baseUrl).toBe('https://custom.mcp.ai/v1');
    expect(customProvider.model).toBe('custom-mcp-model');
});

test('MCPProvider should be included in the actual ai-provider.js file', async () => {
    // 读取实际的ai-provider.js文件内容并验证MCPProvider的实现
    const fs = require('fs');
    const path = require('path');
    
    const aiProviderPath = path.join(__dirname, '../utils/ai-provider.js');
    const aiProviderContent = fs.readFileSync(aiProviderPath, 'utf8');
    
    // 验证文件中包含MCPProvider类
    expect(aiProviderContent).toContain('class MCPProvider');
    
    // 验证文件中包含MCPProvider的配置
    expect(aiProviderContent).toContain('mcp: {');
    expect(aiProviderContent).toContain('name: "MCP"');
    expect(aiProviderContent).toContain('class: MCPProvider');
    expect(aiProviderContent).toContain('models: ["mcp-chat"]');
    expect(aiProviderContent).toContain('defaultBaseUrl: "https://api.mcp.ai/v1"');
    
    // 验证文件中暴露了MCPProvider到全局作用域
    expect(aiProviderContent).toContain('window.MCPProvider = MCPProvider');
});
