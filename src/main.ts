import { Plugin } from 'obsidian';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

interface AccentColor {
	r: number;
	g: number;
	b: number;
}

export default class WindowsAccentSyncPlugin extends Plugin {
	private pollInterval: number | null = null;
	private lastColor: string | null = null;

	async onload() {
		console.log('Windows Accent Sync: loading');

		// Apply immediately on startup
		await this.syncAccentColor();

		// Add a manual command in case someone wants to force-refresh
		this.addCommand({
			id: 'sync-windows-accent-color',
			name: 'Sync Windows accent color now',
			callback: () => this.syncAccentColor(),
		});
	}

	onunload() {
		console.log('Windows Accent Sync: unloading');
		if (this.pollInterval !== null) {
			window.clearInterval(this.pollInterval);
		}
	}

	private async getWindowsAccentColor(): Promise<AccentColor | null> {
		try {
			const { stdout } = await execAsync(
				'powershell -Command "Get-ItemProperty -Path \'HKCU:\\Software\\Microsoft\\Windows\\DWM\' -Name AccentColor | Select-Object -ExpandProperty AccentColor"'
			);

			const raw = parseInt(stdout.trim(), 10);
			if (isNaN(raw)) return null;

			// Windows stores this as ABGR, not ARGB — reverse the byte order
			const b = (raw >> 16) & 0xff;
			const g = (raw >> 8) & 0xff;
			const r = raw & 0xff;

			return { r, g, b };
		} catch (err) {
			console.error('Windows Accent Sync: failed to read registry', err);
			return null;
		}
	}

	private async syncAccentColor() {
		const color = await this.getWindowsAccentColor();
		if (!color) return;

		const colorString = `rgb(${color.r}, ${color.g}, ${color.b})`;

		// Skip if unchanged, no need to touch the DOM
		if (colorString === this.lastColor) return;
		this.lastColor = colorString;

		console.log('Windows Accent Sync: applying', colorString);

		document.body.style.setProperty('--interactive-accent', colorString);
		document.body.style.setProperty('--interactive-accent-hover', this.shade(color, -10));
		document.body.style.setProperty('--text-accent', colorString);
		document.body.style.setProperty('--text-accent-hover', this.shade(color, -10));
	}

	// Simple darken/lighten helper for hover states
	private shade({ r, g, b }: AccentColor, percent: number): string {
		const adjust = (val: number) =>
			Math.max(0, Math.min(255, Math.round(val + (val * percent) / 100)));
		return `rgb(${adjust(r)}, ${adjust(g)}, ${adjust(b)})`;
	}
}