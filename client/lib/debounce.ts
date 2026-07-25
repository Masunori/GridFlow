type DebouncedFunction<TArgs extends unknown[]> = {
	(...args: TArgs): void;
	cancel: () => void;
};

export function debounce<TArgs extends unknown[]>(
	callback: (...args: TArgs) => void,
	delayMs: number,
): DebouncedFunction<TArgs> {
	let timeoutId: ReturnType<typeof setTimeout> | null = null;

	const debounced = (...args: TArgs) => {
		if (timeoutId !== null) {
			clearTimeout(timeoutId);
		}

		timeoutId = setTimeout(() => {
			timeoutId = null;
			callback(...args);
		}, delayMs);
	};

	debounced.cancel = () => {
		if (timeoutId !== null) {
			clearTimeout(timeoutId);
			timeoutId = null;
		}
	};

	return debounced;
}