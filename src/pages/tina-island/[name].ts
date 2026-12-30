/**
 * Jediný endpoint, který obsluhuje všechna překreslení editovaných oblastí.
 * Cesta v URL (`/tina-island/page`, `/tina-island/header`, …) vybírá položku
 * z registru v `src/lib/islands.ts`.
 */
import type { APIRoute } from 'astro';
import { experimental_createIslandRoute } from '@tinacms/astro/experimental';
import { canPreview } from '../../lib/auth';
import { islands } from '../../lib/islands';

export const prerender = false;

const route: APIRoute = experimental_createIslandRoute(islands);

export const ALL: APIRoute = async (context) =>
	(await canPreview(context.request.headers))
		? route(context)
		: new Response('Nepřihlášeno.', { status: 401 });
