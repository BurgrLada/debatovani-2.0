/** Prohlížeč mezery a řídicí znaky ve schématu přeskakuje, takže `java\tscript:` také funguje. */
const isScriptUrl = (value: string) => /^(javascript|vbscript):/i.test(value.replace(/[\u0000-\u0020]/g, ''));

/** Skript v odkazu nebo iframe by běžel na doméně administrace pod účtem toho, kdo stránku otevře. */
export function containsScriptUrl(data: unknown): boolean {
	if (typeof data === 'string') return isScriptUrl(data);
	if (data === null || typeof data !== 'object') return false;
	return Object.values(data).some(containsScriptUrl);
}

/** Do iframe smí jen cizí stránka přes HTTPS. */
export function iframeUrl(url: string | null | undefined): string | null {
	try {
		const parsed = new URL(url ?? '');
		return parsed.protocol === 'https:' ? parsed.href : null;
	} catch {
		return null;
	}
}
