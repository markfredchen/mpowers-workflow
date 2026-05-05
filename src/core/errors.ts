export class MpowersError extends Error {
  public readonly what: string;
  public readonly why: string;
  public readonly fix: string;

  constructor(what: string, why: string, fix: string) {
    super(formatError(what, why, fix));
    this.name = 'MpowersError';
    this.what = what;
    this.why = why;
    this.fix = fix;
  }
}

export function formatError(what: string, why: string, fix: string): string {
  return `[ERROR] ${what} -- ${why} -- ${fix}`;
}
