/** Styly jsou inline ze stejného důvodu jako v `login-screen.tsx`: administrace nemá Tailwind z webu. */
import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import { useCMS, wrapFieldsWithMeta } from 'tinacms';

const BORDER = '1px solid #e1ddec';
const QUERY = '{ categoryConnection(first: 500) { edges { node { name } } } }';

/** Obalená pole mají v typech Tiny jiné props, než jaké čeká `ui.component`; za běhu je dostanou všechny. */
type FieldComponent = never;

type CategoryData = {
	categoryConnection: { edges: ({ node: { name: string } | null } | null)[] | null };
};

/** Hledání nerozlišuje velikost písmen ani diakritiku. */
const fold = (value: string) =>
	value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();

type PickerProps = {
	selected: string[];
	multiple: boolean;
	onChange: (next: string[]) => void;
};

function Picker({ selected, multiple, onChange }: PickerProps) {
	const cms = useCMS();
	const listId = useId();
	const [names, setNames] = useState<string[] | null>(null);
	const [failed, setFailed] = useState(false);
	const [query, setQuery] = useState('');
	const [open, setOpen] = useState(false);

	useEffect(() => {
		let active = true;

		cms.api
			.tina!.request<CategoryData>(QUERY, { variables: {} })
			.then((data) => {
				if (!active) return;
				const loaded = (data.categoryConnection.edges ?? []).flatMap((edge) =>
					edge?.node?.name ? [edge.node.name] : [],
				);
				setNames(loaded.sort((a, b) => a.localeCompare(b, 'cs')));
			})
			.catch(() => active && setFailed(true));

		return () => {
			active = false;
		};
	}, [cms]);

	const toggle = (name: string) => {
		if (selected.includes(name)) {
			onChange(selected.filter((item) => item !== name));
		} else {
			onChange(multiple ? [...selected, name] : [name]);
		}
	};

	const shown = (names ?? []).filter((name) => fold(name).includes(fold(query.trim())));

	const onKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			setOpen(false);
		} else if (event.key === 'Enter') {
			event.preventDefault();
			if (query.trim() && shown.length > 0) {
				if (!selected.includes(shown[0])) toggle(shown[0]);
				setQuery('');
			}
		}
	};

	let message: string | null = null;
	if (failed) message = 'Rubriky se nepodařilo načíst. Zkuste stránku obnovit.';
	else if (names === null) message = 'Načítám rubriky…';
	else if (shown.length === 0) message = 'Taková rubrika není. Přidáte ji v sekci Rubriky.';

	return (
		<div
			onBlur={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget)) {
					setOpen(false);
					setQuery('');
				}
			}}
		>
			<div
				style={{
					display: 'flex',
					flexWrap: 'wrap',
					gap: 6,
					padding: 8,
					background: '#fff',
					border: BORDER,
					borderRadius: 6,
				}}
			>
				{selected.map((name) => (
					<span
						key={name}
						style={{
							display: 'inline-flex',
							alignItems: 'center',
							gap: 4,
							padding: '2px 4px 2px 8px',
							background: '#e8f1f8',
							color: '#0d3c61',
							borderRadius: 4,
							fontSize: 13,
						}}
					>
						{name}
						<button
							type="button"
							aria-label={`Odebrat rubriku ${name}`}
							onClick={() => toggle(name)}
							style={{ padding: '0 6px', fontSize: 16, lineHeight: '20px' }}
						>
							×
						</button>
					</span>
				))}
				<input
					type="text"
					value={query}
					placeholder="Hledat rubriku…"
					aria-label="Hledat rubriku"
					aria-expanded={open}
					aria-controls={listId}
					role="combobox"
					autoComplete="off"
					onFocus={() => setOpen(true)}
					onClick={() => setOpen(true)}
					onKeyDown={onKeyDown}
					onChange={(event) => {
						setQuery(event.target.value);
						setOpen(true);
					}}
					style={{ flex: '1 1 130px', minWidth: 0, padding: 3, border: 0, fontSize: 14 }}
				/>
			</div>
			{open && (
				<div
					id={listId}
					role="group"
					aria-label="Rubriky"
					// Klik na popisek by jinak sebral fokus hledání a seznam by se zavřel dřív, než se volba přepne.
					onMouseDown={(event) => event.preventDefault()}
					style={{
						marginTop: 4,
						maxHeight: 260,
						overflowY: 'auto',
						background: '#fff',
						border: BORDER,
						borderRadius: 6,
						boxShadow: '0 4px 12px rgba(0, 0, 0, 0.12)',
						fontSize: 14,
					}}
				>
					{message ? (
						<div style={{ padding: 12, color: '#595959' }}>{message}</div>
					) : (
						shown.map((name) => (
							<label
								key={name}
								style={{ display: 'flex', gap: 10, padding: '7px 12px', cursor: 'pointer' }}
							>
								<input
									type="checkbox"
									checked={selected.includes(name)}
									onChange={() => toggle(name)}
								/>
								{name}
							</label>
						))
					)}
				</div>
			)}
		</div>
	);
}

export const CategoriesField = wrapFieldsWithMeta(({ input }) => (
	<Picker
		multiple
		selected={Array.isArray(input.value) ? input.value.filter(Boolean) : []}
		onChange={(next) => input.onChange(next)}
	/>
)) as FieldComponent;

export const CategoryField = wrapFieldsWithMeta(({ input }) => (
	<Picker
		multiple={false}
		selected={input.value ? [String(input.value)] : []}
		onChange={(next) => input.onChange(next[0] ?? '')}
	/>
)) as FieldComponent;
