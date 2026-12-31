import type { Collection } from 'tinacms';
import { CategoriesField } from '../category-picker';
import { slugify } from '../slugify';
import { localizedRoute } from './routing';

/** Aktuality — 356 článků migrovaných z WordPressu. */
export const ArticleCollection: Collection = {
	name: 'article',
	label: 'Aktuality',
	path: 'src/content/article',
	format: 'mdx',
	defaultItem: () => ({ date: new Date().toISOString() }),
	ui: {
		router: ({ document }) =>
			localizedRoute(document._sys.breadcrumbs, (slug) => `/aktuality/${slug}/`),
		filename: {
			// Slug drží staré URL, aby po přechodu neztratily platnost odkazy
			// a pozice ve vyhledávačích.
			slugify: (values) => slugify(values?.title),
		},
	},
	fields: [
		{ type: 'string', name: 'title', label: 'Titulek', isTitle: true, required: true },
		{ type: 'datetime', name: 'date', label: 'Datum vydání', required: true },
		{ type: 'string', name: 'perex', label: 'Perex', ui: { component: 'textarea' } },
		{ type: 'image', name: 'cover', label: 'Úvodní obrázek' },
		{ type: 'string', name: 'coverAlt', label: 'Popis úvodního obrázku (alt)' },
		{ type: 'string', name: 'author', label: 'Autor' },
		{
			type: 'string',
			name: 'categories',
			label: 'Rubriky',
			list: true,
			ui: { component: CategoriesField },
		},
		{ type: 'boolean', name: 'draft', label: 'Rozpracované (nepublikovat)' },
		{ type: 'rich-text', name: 'body', label: 'Text', isBody: true },
	],
};
