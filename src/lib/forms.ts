/**
 * Odesílání formulářů a přihlášek k newsletteru.
 *
 * Příjemce určuje server podle klíče v adrese (`/api/formular/<klíč>`), nikdy
 * odesílatel — jinak by šlo přes web rozesílat poštu komukoli.
 */
import './env';
import nodemailer from 'nodemailer';

const RECIPIENTS: Record<string, string> = {
	'zapojte-se': 'info@debatovani.cz',
	workshop: 'zacinam@debatovani.cz',
};

export const recipientFor = (key: string | undefined) =>
	key && Object.hasOwn(RECIPIENTS, key) ? RECIPIENTS[key] : undefined;

/** Past na roboty: pole je skryté, takže ho člověk nechá prázdné. */
export const HONEYPOT = 'web_url';

/** Který formulář na stránce to byl. Hlášení se pak ukáže jen u něj. */
export const FORM_ID = 'formular_id';

const MAX_FIELDS = 20;
const MAX_LENGTH = 5000;
const EMAIL = /^[^\s@<>,;"]{1,64}@[^\s@<>,;"]+\.[^\s@<>,;".]{2,}$/;

export const isEmail = (value: string) => value.length <= 254 && EMAIL.test(value);

export type FieldValue = { name: string; value: string };

/** Vrací `null`, když data nevypadají jako vyplněný formulář. */
export function readFields(form: FormData): FieldValue[] | null {
	const fields: FieldValue[] = [];
	for (const [name, raw] of form) {
		if (name === HONEYPOT || name === FORM_ID) continue;
		if (typeof raw !== 'string' || !/^[\w-]{1,40}$/.test(name) || raw.length > MAX_LENGTH) return null;
		if (fields.length >= MAX_FIELDS) return null;
		fields.push({ name, value: raw.trim() });
	}
	const email = fields.find((f) => f.name === 'email')?.value ?? '';
	return isEmail(email) ? fields : null;
}

const WINDOW = 10 * 60_000;
const LIMIT = 5;
const hits = new Map<string, number[]>();

export function allowRequest(ip: string, now = Date.now()): boolean {
	for (const [key, times] of hits) {
		if (now - (times.at(-1) ?? 0) > WINDOW) hits.delete(key);
	}
	const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW);
	if (recent.length >= LIMIT) return false;
	hits.set(ip, [...recent, now]);
	return true;
}

/** `x-real-ip` nastavuje nginx. Hlavičce Cloudflare věří jen on, a jen z adres Cloudflare. */
export const clientIp = (request: Request) => request.headers.get('x-real-ip') ?? 'neznama';

let transport: nodemailer.Transporter | undefined;

export async function sendForm(to: string, page: string, fields: FieldValue[]) {
	transport ??= nodemailer.createTransport({
		host: process.env.SMTP_HOST ?? '127.0.0.1',
		port: Number(process.env.SMTP_PORT ?? 25),
		secure: false,
		// Lokální poštovní server má certifikát na jméno stroje, ne na 127.0.0.1.
		tls: { rejectUnauthorized: false },
		connectionTimeout: 10_000,
		socketTimeout: 15_000,
	});
	await transport.sendMail({
		from: { name: 'debatovani.cz', address: process.env.FORM_FROM ?? 'web@debatovani.cz' },
		to: process.env.FORM_TO_OVERRIDE || to,
		replyTo: fields.find((f) => f.name === 'email')?.value,
		subject: 'debatování.cz: Vyplněný formulář',
		text: [...fields.map((f) => `${f.name}:\n${f.value || '(nevyplněno)'}\n`), `Stránka: ${page}`].join('\n'),
	});
}

/** Stejný formulář Ecomailu, jaký používal widget na původním webu. */
const ECOMAIL = 'https://debatovani.ecomailapp.cz/public/subscribe/7/c01458c4e85a58f0047857fac06ae283';

/** Ecomail opakované přihlášení hlásí jako chybu a pozná se jen podle textu. */
const ALREADY_SUBSCRIBED = /již registrován/i;

export async function subscribe(email: string, lang: string): Promise<boolean> {
	const response = await fetch(`${process.env.NEWSLETTER_URL ?? ECOMAIL}?source=basic&ln=${lang}`, {
		method: 'POST',
		body: new URLSearchParams({ email, updateExisting: 'false' }),
		signal: AbortSignal.timeout(10_000),
	});
	if (!response.ok) return false;
	const result = (await response.json()) as { success?: boolean; message?: string };
	if (result.success === true || ALREADY_SUBSCRIBED.test(result.message ?? '')) return true;
	console.warn('[newsletter] Ecomail přihlášení odmítl:', result.message);
	return false;
}

/** Zpět na stránku, ze které formulář přišel. Cizí adresa skončí na úvodní stránce. */
export function backTo(request: Request, state: 'ok' | 'chyba' | 'limit', kind: 'formular' | 'newsletter', id?: string): Response {
	let path = '/';
	try {
		const referer = new URL(request.headers.get('referer') ?? '');
		if (referer.host === request.headers.get('host')) path = referer.pathname.replace(/^\/+/, '/');
	} catch {
		// Bez refereru se vrací na úvodní stránku.
	}
	return new Response(null, {
		status: 303,
		headers: { location: `${path}?${kind}=${state}${id ? `&f=${id}` : ''}#${id ?? kind}`, 'cache-control': 'no-store' },
	});
}

export const refererPath = (request: Request) => {
	try {
		return new URL(request.headers.get('referer') ?? '').pathname;
	} catch {
		return 'neznámá';
	}
};
