/**
 * Akce z debata21 pro vykreslování na serveru.
 *
 * Stránky na API nikdy nečekají: seznam se obnovuje na pozadí a při výpadku
 * platí poslední úspěšný. Vykreslené stránky se zahodí, jen když se seznam změní.
 */
import { loadPayload, toEvents, type DebateEvent, type Debata21Event } from './events';
import { invalidateRenderCache } from './render-cache';

const REFRESH = 5 * 60_000;
const RETRY = 60_000;

let payload: Debata21Event[] = [];
let shown = '';
let first: Promise<void> | undefined;

async function refresh(): Promise<void> {
	const next = await loadPayload(first ? 10_000 : 2_000);
	if (next) payload = next;
	const now = JSON.stringify(toEvents(payload));
	if (now !== shown) {
		shown = now;
		invalidateRenderCache('změna v akcích');
	}
	setTimeout(() => void refresh(), next ? REFRESH : RETRY).unref();
}

export async function upcomingEvents(lang = 'cs'): Promise<DebateEvent[]> {
	first ??= refresh();
	await first;
	return toEvents(payload, lang);
}
