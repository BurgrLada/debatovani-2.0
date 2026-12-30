import type { APIRoute } from 'astro';
import { FORM_ID, HONEYPOT, allowRequest, backTo, clientIp, readFields, recipientFor, refererPath, sendForm } from '../../../lib/forms';

export const prerender = false;

export const POST: APIRoute = async ({ params, request }) => {
	const to = recipientFor(params.klic);
	if (!to) return new Response('Neznámý formulář', { status: 404 });

	const form = await request.formData().catch(() => null);
	if (!form) return backTo(request, 'chyba', 'formular');
	const id = String(form.get(FORM_ID) ?? '').match(/^[a-z0-9-]{1,80}$/)?.[0];
	if (form.get(HONEYPOT)) return backTo(request, 'ok', 'formular', id);

	const fields = readFields(form);
	if (!fields) return backTo(request, 'chyba', 'formular', id);
	if (!allowRequest(clientIp(request))) return backTo(request, 'limit', 'formular', id);

	try {
		await sendForm(to, refererPath(request), fields);
		return backTo(request, 'ok', 'formular', id);
	} catch (error) {
		console.error('[formular] Odeslání selhalo:', error instanceof Error ? error.message : error);
		return backTo(request, 'chyba', 'formular', id);
	}
};
