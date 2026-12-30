import type { APIRoute } from 'astro';
import { HONEYPOT, allowRequest, backTo, clientIp, isEmail, refererPath, subscribe } from '../../lib/forms';
import { langFromPath } from '../../lib/i18n';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
	const form = await request.formData().catch(() => null);
	const email = String(form?.get('email') ?? '').trim();
	if (form?.get(HONEYPOT)) return backTo(request, 'ok', 'newsletter');
	if (!isEmail(email)) return backTo(request, 'chyba', 'newsletter');
	if (!allowRequest(clientIp(request))) return backTo(request, 'limit', 'newsletter');

	try {
		const ok = await subscribe(email, langFromPath(refererPath(request)));
		return backTo(request, ok ? 'ok' : 'chyba', 'newsletter');
	} catch (error) {
		console.error('[newsletter] Přihlášení selhalo:', error instanceof Error ? error.message : error);
		return backTo(request, 'chyba', 'newsletter');
	}
};
