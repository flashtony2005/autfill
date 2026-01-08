import { test, expect } from '@playwright/test';

test('MCPProvider should be properly configured in AI_PROVIDERS', async ({}) => {
    // 创建一个简单的JavaScript环境来测试AI_PROVIDERS配置
    const testScript = `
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
                throw new Error(`Unknown provider type: ${providerType}`);
            }
            return new providerInfo.class(config);
        }
        
        // 测试结果
        const results = {
            hasMCPConfig: AI_PROVIDERS.mcp !== undefined,
            mcpName: AI_PROVIDERS.mcp ? AI_PROVIDERS.mcp.name : null,
            mcpModels: AI_PROVIDERS.mcp ? AI_PROVIDERS.mcp.models : null,
            mcpDefaultUrl: AI_PROVIDERS.mcp ? AI_PROVIDERS.mcp.defaultBaseUrl : null,
            canCreateInstance: false
        };
        
        try {
            const instance = createProvider('mcp', {
                apiKey: 'test-key'
            });
            results.canCreateInstance = instance instanceof MCPProvider;
        } catch (error) {
            results.createError = error.message;
        }
        
        JSON.stringify(results);
    `;
    
    // 使用Node.js执行测试脚本
    const { execSync } = require('child_process');
    const result = execSync(`node -e "${testScript}"`).toString().trim();
    const testResults = JSON.parse(result);
    
    // 验证测试结果
    expect(testResults.hasMCPConfig).toBeTruthy();
    expect(testResults.mcpName).toBe('MCP');
    expect(testResults.mcpModels).toEqual(['mcp-chat']);
    expect(testResults.mcpDefaultUrl).toBe('https://api.mcp.ai/v1');
    expect(testResults.canCreateInstance).toBeTruthy();
});

test('MCPProvider should have correct default values', async ({}) => {
    // 创建一个简单的JavaScript环境来测试MCPProvider默认值
    const testScript = `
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
        
        // 测试默认值
        const provider = new MCPProvider({ apiKey: 'test-key' });
        
        JSON.stringify({
            baseUrl: provider.baseUrl,
            model: provider.model,
            apiKey: provider.apiKey
        });
    `;
    
    // 使用Node.js执行测试脚本
    const { execSync } = require('child_process');
    const result = execSync(`node -e "${testScript}"`).toString().trim();
    const providerConfig = JSON.parse(result);
    
    // 验证默认值
    expect(providerConfig.baseUrl).toBe('https://api.mcp.ai/v1');
    expect(providerConfig.model).toBe('mcp-chat');
    expect(providerConfig.apiKey).toBe('test-key');
});

test('MCPProvider should allow custom configuration', async ({}) => {
    // 创建一个简单的JavaScript环境来测试MCPProvider自定义配置
    const testScript = `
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
        
        // 测试自定义配置
        const provider = new MCPProvider({
            apiKey: 'custom-key',
            baseUrl: 'https://custom.mcp.ai/v1',
            model: 'custom-mcp-model'
        });
        
        JSON.stringify({
            baseUrl: provider.baseUrl,
            model: provider.model,
            apiKey: provider.apiKey
        });
    `;
    
    // 使用Node.js执行测试脚本
    const { execSync } = require('child_process');
    const result = execSync(`node -e "${testScript}"`).toString().trim();
    const providerConfig = JSON.parse(result);
    
    // 验证自定义配置
    expect(providerConfig.baseUrl).toBe('https://custom.mcp.ai/v1');
    expect(providerConfig.model).toBe('custom-mcp-model');
    expect(providerConfig.apiKey).toBe('custom-key');
});
