class SecurityUtils {
  static XSS_PATTERNS = [
    /<script[^>]*>.*?<\/script>/gi,
    /<iframe[^>]*>.*?<\/iframe>/gi,
    /<object[^>]*>.*?<\/object>/gi,
    /<embed[^>]*>.*?<\/embed>/gi,
    /on\w+\s*=\s*["'][^"']*["']/gi,
    /javascript\s*:/gi,
    /<[^>]+on\w+\s*=/gi
  ];

  static SQL_INJECTION_PATTERNS = [
    /(\b(SELECT|INSERT|UPDATE|DELETE|DROP|UNION|ALTER|CREATE|TRUNCATE)\b)/gi,
    /['";]/g,
    /--/g,
    /\/\*/g,
    /\*\//g
  ];

  static sanitizeContent(content) {
    if (typeof content !== "string") {
      return content;
    }

    let sanitized = content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#x27;");

    this.XSS_PATTERNS.forEach(pattern => {
      sanitized = sanitized.replace(pattern, "");
    });

    return sanitized;
  }

  static validateApiKey(apiKey) {
    if (!apiKey || typeof apiKey !== "string") {
      return { valid: false, error: "API key is required" };
    }

    const trimmedKey = apiKey.trim();
    if (trimmedKey.length < 10) {
      return { valid: false, error: "API key is too short" };
    }

    if (trimmedKey.includes(" ") || trimmedKey.includes("\n")) {
      return { valid: false, error: "API key contains invalid characters" };
    }

    return { valid: true };
  }

  static validateFile(file) {
    const errors = [];

    if (!file) {
      errors.push("No file provided");
      return { valid: false, errors };
    }

    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      errors.push(`File size exceeds ${maxSize / 1024 / 1024}MB limit`);
    }

    const allowedTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "text/plain"
    ];

    if (!allowedTypes.includes(file.type)) {
      errors.push("Unsupported file type. Only Excel(.xlsx) and Word(.docx) files are allowed");
    }

    const dangerousExtensions = [".exe", ".bat", ".cmd", ".sh", ".php", ".js", ".html", ".htm"];
    const fileName = file.name.toLowerCase();
    if (dangerousExtensions.some(ext => fileName.endsWith(ext))) {
      errors.push("File type not allowed for security reasons");
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  static sanitizeFileName(fileName) {
    if (!fileName || typeof fileName !== "string") {
      return "unknown";
    }

    return fileName
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .substring(0, 255);
  }

  static generateSecureId() {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, "0")).join("");
  }

  static escapeHtml(str) {
    if (typeof str !== "string") {
      return "";
    }
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#x27;");
  }

  static checkContentSafety(content) {
    const warnings = [];

    if (typeof content !== "string") {
      return { safe: true, warnings };
    }

    this.XSS_PATTERNS.forEach(pattern => {
      if (pattern.test(content)) {
        warnings.push("Potential XSS content detected");
      }
    });

    return {
      safe: warnings.length === 0,
      warnings
    };
  }
}

const securityUtils = new SecurityUtils();
export default securityUtils;
export { SecurityUtils };
