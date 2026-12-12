// Sequential execution keeps peak memory bounded and shares the validated archive.
if (process.argv[2] !== '--out-dir' || !process.argv[3]) {
  throw new Error('Usage: bun tests/integration-progression-reports.ts --out-dir DIRECTORY');
}
await import('./integration-class-statistics.test');
await import('./integration-import-progression.test');
await import('./integration-import-weapon-progression.test');
await import('./integration-weapon-slot-progression.test');
