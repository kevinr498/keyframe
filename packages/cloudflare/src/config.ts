export interface KeyframeCloudflareConfig {
  application: string;
  runtime: {
    compatibilityDate: string;
  };
  observability: {
    enabled: boolean;
    sampling: {
      normal: number;
      errors: number;
      slowActions: number;
    };
    privacy: {
      maskInputs: boolean;
      captureText: boolean;
    };
  };
  storage: {
    database: string;
    sessions: string;
    events: string;
    archive: string;
    analytics: string;
  };
}

export function defineConfig(config: KeyframeCloudflareConfig): KeyframeCloudflareConfig {
  return config;
}

