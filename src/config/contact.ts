export const SUPPORT_EMAIL = 'support@resumespec.com';
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}`;
export const SUPPORT_BRAND_NAME = 'ResumeSpec';

export function buildSupportMailto(subject?: string): string {
  if (!subject) return SUPPORT_MAILTO;
  return `${SUPPORT_MAILTO}?subject=${encodeURIComponent(subject)}`;
}
