let currentForms = [];
let detected = false;

async function init() {
  try {
    // FormDetector和ContentInjector已经在各自的文件中初始化并暴露到全局作用域
    // 这里不需要重新初始化
    console.log("Content script initialized");
  } catch (error) {
    console.error("Initialization error:", error);
  }
}

// 暴露到全局作用域，供测试页面使用
window.FillifyContentScript = true;

// 页面加载完成后自动执行表单检测
document.addEventListener('DOMContentLoaded', () => {
  console.log('📦 Fillify 内容脚本已加载，自动检测表单');
  
  // 立即初始化表单检测器
  if (!formDetector) {
    formDetector = new FormDetector();
  }
  
  // 立即检测表单
  currentForms = formDetector.detectForms();
  console.log('✅ 自动表单检测完成，检测到表单数量:', currentForms.length);
  
  // 显示调试信息
  if (currentForms.length > 0) {
    console.log('📋 检测到的表单详情:');
    currentForms.forEach((form, index) => {
      console.log(`   ${index + 1}. 表单 ID: ${form.id}`);
      console.log(`      - 字段数量: ${form.fields.length}`);
      console.log(`      - 表单类型: ${form.type}`);
      console.log(`      - 表单评分: ${form.score.toFixed(2)}`);
    });
  } else {
    console.log('⚠️  未检测到表单，尝试兜底检测...');
    
    // 手动执行兜底检测
    const allInputs = document.querySelectorAll("input:not([type=hidden]), textarea, select");
    if (allInputs.length > 0) {
      console.log(`   ✅ 页面有 ${allInputs.length} 个输入元素，应该可以触发兜底检测`);
      
      // 创建兜底表单
      const bodyForm = {
        id: "body-form",
        element: document.body,
        fields: Array.from(allInputs).map(input => {
          // 手动分析字段
          const fd = new FormDetector();
          return fd.analyzeField(input);
        }).filter(Boolean),
        score: 0.5,
        type: "general",
        typeConfidence: 0,
        timestamp: Date.now()
      };
      
      currentForms = [bodyForm];
      console.log(`   ✅ 兜底检测完成，创建了 ${currentForms.length} 个表单`);
    } else {
      console.log('   ❌ 页面没有可见输入元素');
    }
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📨 收到来自扩展的消息:', message);
  
  switch (message.type) {
    case "DETECT_FORMS":
      if (!formDetector) {
        formDetector = new FormDetector();
      }
      currentForms = formDetector.detectForms();
      console.log('🔍 消息触发表单检测，检测到表单数量:', currentForms.length);
      sendResponse({ success: true, forms: currentForms });
      break;

    case "GET_PAGE_SNAPSHOT":
      if (!formDetector) formDetector = new FormDetector();
      const html = formDetector.getDomSnapshot();
      sendResponse({ success: true, html });
      break;

    case "VERIFY_AI_FORM":
      if (!formDetector) formDetector = new FormDetector();
      const aiForm = formDetector.createFormFromAI(message.aiData);
      if (aiForm) {
        currentForms = [aiForm];
        sendResponse({ success: true, form: aiForm });
      } else {
        sendResponse({ success: false });
      }
      break;

    case "FILL_FORM":
      console.log('📝 FILL_FORM 消息处理开始');
      console.log('   - formId:', message.formId);
      console.log('   - content:', message.content);
      console.log('   - isFileData:', message.isFileData);
      console.log('   - currentForms 数量:', currentForms.length);
      console.log('   - currentForms IDs:', currentForms.map(f => f.id));
      
      if (!contentInjector) {
        console.log('   - 创建新的 ContentInjector 实例');
        contentInjector = new ContentInjector();
      }
      const formInfo = currentForms.find(f => f.id === message.formId);
      console.log('   - 找到的表单:', formInfo ? formInfo.id : '未找到');
      
      if (formInfo) {
        console.log('   - 表单字段数量:', formInfo.fields.length);
        console.log('   - 表单字段:', formInfo.fields.map(f => ({ name: f.name, label: f.label, type: f.type })));
        
        contentInjector.fillForm(formInfo, message.content, message.isFileData)
          .then(result => {
            console.log('✅ fillForm 完成，结果:', result);
            sendResponse(result);
          })
          .catch(error => {
            console.error('❌ fillForm 失败:', error);
            sendResponse({ success: false, error: error.message });
          });
        return true;
      } else {
        console.error('❌ 未找到表单 ID:', message.formId);
        sendResponse({ success: false, error: "Form not found" });
      }
      break;

    case "GET_FORMS":
      sendResponse({ success: true, forms: currentForms });
      break;

    case "GET_PROMPT_TEMPLATE":
      if (!formDetector) {
        formDetector = new FormDetector();
      }
      const template = formDetector.getPromptTemplate(message.formType, message.fields, message.fileData);
      sendResponse({ success: true, template });
      break;

    default:
      sendResponse({ success: false, error: "Unknown message type" });
  }
});

console.log("AI Autofill content script loaded");
