import type { Collection } from 'tinacms';
import { slugify } from '../slugify';

/**
 * Rubriky nabízené ve výběru u aktualit. Články ukládají název rubriky,
 * ne odkaz na její soubor, a obě jazykové verze sdílejí jeden seznam.
 */
export const CategoryCollection: Collection = {
	name: 'category',
	label: 'Rubriky',
	path: 'src/content/category',
	format: 'json',
	ui: {
		allowedActions: { createFolder: false, createNestedFolder: false },
		filename: { slugify: (values) => slugify(values?.name) },
	},
	fields: [
		{
			type: 'string',
			name: 'name',
			label: 'Název',
			description:
				'Přejmenování ani smazání se nepropíše do článků a bloků, které už rubriku mají. Rubriku „Portál“ nepřejmenovávejte, podle názvu z ní bere aktuality portál debatování.',
			isTitle: true,
			required: true,
		},
	],
};
