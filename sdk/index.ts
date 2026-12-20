/**
 * Draft, type-only contracts. This file does not provide SDK implementations.
 * All operations require explicit invocation and return errors rather than
 * treating an unavailable check as a successful security decision.
 */

export type ModuleKind =
  | 'core'
  | 'edr'
  | 'network'
  | 'snoak'
  | 'anti-phishing'
  | 'verification'
  | 'audit';

export type ErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'invalid-input'
  | 'unavailable'
  | 'cancelled'
  | 'internal';

export type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: { readonly code: ErrorCode; readonly message: string } };

export interface ModuleInfo<K extends ModuleKind> {
  readonly kind: K;
  readonly implementation: string;
  readonly implementationVersion: string;
  /** Implementation-specific operation identifiers, not a grant of permission. */
  readonly capabilities: readonly string[];
}

export interface SecurityModule<K extends ModuleKind> {
  readonly info: ModuleInfo<K>;
  close(): Promise<Result<void>>;
}

export interface Finding {
  readonly code: string;
  readonly description: string;
}

export interface CoreSecurity extends SecurityModule<'core'> {
  /** Evaluate only; does not grant, revoke, or enforce permissions. */
  evaluatePermission(request: {
    readonly subject: string;
    readonly action: string;
    readonly resource: string;
  }): Promise<Result<{ readonly decision: 'allow' | 'deny' | 'indeterminate'; readonly reasons: readonly Finding[] }>>;
}

export interface SystemEvent {
  readonly type: string;
  /** Unix epoch milliseconds. */
  readonly occurredAt: number;
  readonly source: string;
  readonly attributes: Readonly<Record<string, string>>;
}

export interface EdrSecurity extends SecurityModule<'edr'> {
  /** Analyze a caller-supplied event; this does not start system collection. */
  analyzeEvent(event: SystemEvent): Promise<Result<{ readonly findings: readonly Finding[] }>>;
}

export interface NetworkSecurity extends SecurityModule<'network'> {
  /** Evaluate a caller-supplied connection; this does not enforce a rule. */
  evaluateConnection(connection: {
    readonly protocol: string;
    readonly destination: string;
    readonly port: number;
  }): Promise<Result<{ readonly decision: 'allow' | 'deny' | 'indeterminate'; readonly reasons: readonly Finding[] }>>;
}

export interface SnoakSecurity extends SecurityModule<'snoak'> {
  /**
   * Execute only if the implementation can enforce all requested limits.
   * Otherwise return an error; never fall back to unisolated execution.
   */
  execute(request: {
    readonly language: string;
    readonly source: string;
    readonly limits: {
      readonly timeMs: number;
      readonly memoryBytes: number;
      readonly network: 'disabled';
    };
  }): Promise<Result<{ readonly exitCode: number; readonly stdout: string; readonly stderr: string }>>;
}

export interface AntiPhishingSecurity extends SecurityModule<'anti-phishing'> {
  /** Inspect supplied text and URLs without contacting the URLs. */
  analyze(input: {
    readonly text: string;
    readonly urls: readonly string[];
  }): Promise<Result<{
    readonly level: 'none' | 'warning' | 'high';
    readonly findings: readonly Finding[];
    readonly links: readonly { readonly url: string; readonly findings: readonly Finding[] }[];
  }>>;
}

export interface VerificationSecurity extends SecurityModule<'verification'> {
  /** The expected digest must come from a separately trusted source. */
  verifyDigest(input: {
    readonly data: Uint8Array;
    readonly algorithm: string;
    readonly expectedDigest: Uint8Array;
  }): Promise<Result<{ readonly matches: boolean }>>;
}

export interface AuditSecurity extends SecurityModule<'audit'> {
  /** A successful return means accepted by the implementation, not necessarily persisted. */
  record(event: {
    readonly type: string;
    /** Unix epoch milliseconds. */
    readonly occurredAt: number;
    readonly attributes: Readonly<Record<string, string>>;
  }): Promise<Result<void>>;
}

/** Absent modules are unavailable; callers must not infer that a check passed. */
export interface SecuritySdk {
  readonly core?: CoreSecurity;
  readonly edr?: EdrSecurity;
  readonly network?: NetworkSecurity;
  readonly snoak?: SnoakSecurity;
  readonly antiPhishing?: AntiPhishingSecurity;
  readonly verification?: VerificationSecurity;
  readonly audit?: AuditSecurity;
}
