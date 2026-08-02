export interface SEOImage {
  url: string;
  alt?: string;
  width?: number;
  height?: number;
}

export interface OpenGraphSEO {
  title?: string;
  description?: string;
  image?: string | SEOImage;
  type?: "website" | "article" | "profile" | "product";
  locale?: string;
}

export interface PageSEO {
  title: string;
  description: string;
  canonical?: string;
  robots?: "index,follow" | "noindex,nofollow" | "noindex,follow" | "index,nofollow";
  image?: string | SEOImage;
  openGraph?: OpenGraphSEO;
  alternates?: Record<string, string>;
}

export interface PageDefinition<TProps extends Record<string, unknown> = Record<string, never>> {
  route: string;
  seo: PageSEO;
  prerender?: boolean;
  props?: TProps;
}

export function defineSEO(seo: PageSEO): PageSEO {
  return seo;
}

export function definePage<TProps extends Record<string, unknown> = Record<string, never>>(
  page: PageDefinition<TProps>,
): PageDefinition<TProps> {
  return {
    prerender: true,
    ...page,
  };
}

