/**
 * Client for the assessment module: grading policy, teacher grade matrix,
 * class results, published certificates and the Egyptian control room
 * (secret numbers, double entry, grace marks).
 *
 * Contract notes:
 * - Bodies are sent as a JSON string on purpose: the shared http client
 *   strips null fields from object bodies, but this contract uses
 *   `score: null` to mean "not entered yet" (never a zero), so nulls must
 *   reach the server literally.
 * - A missing endpoint (404) or missing permission (403) is surfaced as a
 *   typed error so screens show a clear Arabic message instead of fake data.
 */
import httpClient from './http-client';
import type {
  AssessmentPolicy,
  CertificateDetail,
  CertificateSummary,
  ClassResults,
  ControlBatch,
  ControlBatchDetail,
  ControlEntry,
  CreateControlBatchPayload,
  GradeMatrix,
  MatrixContext,
  MatrixEntryPayload,
  PolicyBand,
  PolicyComponent,
  PolicyTemplate,
  PublishCertificatesResult,
  SavePolicyPayload,
  SubmitMatrixResult,
} from '@/types/assessment';

export type AssessmentErrorKind =
  | 'notAvailable'
  | 'forbidden'
  | 'network'
  | 'server';

export class AssessmentApiError extends Error {
  kind: AssessmentErrorKind;
  status?: number;
  serverMessage?: string;

  constructor(kind: AssessmentErrorKind, status?: number, serverMessage?: string) {
    super(serverMessage || kind);
    this.name = 'AssessmentApiError';
    this.kind = kind;
    this.status = status;
    this.serverMessage = serverMessage;
  }
}

type Rec = Record<string, unknown>;

function asRecord(value: unknown): Rec {
  return value && typeof value === 'object' ? (value as Rec) : {};
}

function unwrap(value: unknown): unknown {
  const rec = asRecord(value);
  return 'data' in rec && rec.data !== undefined ? rec.data : value;
}

function asArray(value: unknown): Rec[] {
  const list = unwrap(value);
  return Array.isArray(list) ? list.map(asRecord) : [];
}

function str(rec: Rec, ...keys: string[]): string | undefined {
  for (const key of keys) {
    const v = rec[key];
    if (typeof v === 'string' && v.length > 0) return v;
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  }
  return undefined;
}

function num(rec: Rec, key: string): number | null {
  const v = rec[key];
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) {
    return Number(v);
  }
  return null;
}

function numOr(rec: Rec, key: string, fallback: number): number {
  return num(rec, key) ?? fallback;
}

function bool(rec: Rec, key: string, fallback = false): boolean {
  return typeof rec[key] === 'boolean' ? (rec[key] as boolean) : fallback;
}

/** Band may arrive as a plain label or as { labelAr } — normalize to label. */
function bandLabel(value: unknown): string | null {
  if (typeof value === 'string' && value.trim()) return value;
  const rec = asRecord(value);
  return str(rec, 'labelAr', 'label', 'nameAr', 'name') ?? null;
}

/** Name lists may arrive as strings or as { nameAr/name } objects. */
function nameList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) =>
      typeof item === 'string'
        ? item
        : (str(asRecord(item), 'nameAr', 'name', 'labelAr', 'label') ?? ''),
    )
    .filter(Boolean);
}

function toComponent(raw: Rec, index: number): PolicyComponent {
  return {
    id: str(raw, 'id'),
    name: str(raw, 'name') ?? str(raw, 'nameAr') ?? '',
    nameAr: str(raw, 'nameAr') ?? null,
    maxScore: numOr(raw, 'maxScore', 0),
    weight: numOr(raw, 'weight', 0),
    displayOrder: numOr(raw, 'displayOrder', index),
    sourceType: str(raw, 'sourceType') ?? null,
  };
}

function toBand(raw: Rec): PolicyBand {
  return {
    id: str(raw, 'id'),
    labelAr: str(raw, 'labelAr') ?? str(raw, 'label') ?? '',
    label: str(raw, 'label') ?? null,
    minPercent: numOr(raw, 'minPercent', 0),
    maxPercent: numOr(raw, 'maxPercent', 0),
  };
}

function toPolicy(rawValue: unknown): AssessmentPolicy {
  const raw = asRecord(unwrap(rawValue));
  return {
    id: str(raw, 'id') ?? '',
    name: str(raw, 'name') ?? '',
    academicYearId: str(raw, 'academicYearId') ?? '',
    termId: str(raw, 'termId') ?? '',
    gradeLevelId: str(raw, 'gradeLevelId') ?? '',
    version: num(raw, 'version') ?? undefined,
    status: str(raw, 'status'),
    passPercent: numOr(raw, 'passPercent', 50),
    secondRoundMaxFailed: numOr(raw, 'secondRoundMaxFailed', 0),
    components: asArray(raw.components)
      .map(toComponent)
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)),
    bands: asArray(raw.bands).map(toBand),
  };
}

function toCertificateSummary(raw: Rec): CertificateSummary {
  const student = asRecord(raw.student);
  return {
    id: str(raw, 'id') ?? '',
    studentId: str(raw, 'studentId') ?? str(student, 'id') ?? '',
    studentName:
      str(raw, 'studentName') ?? str(student, 'nameAr', 'name') ?? '',
    version: numOr(raw, 'version', 1),
    percent: num(raw, 'percent'),
    band: bandLabel(raw.band),
    status: str(raw, 'status') ?? '',
  };
}

function toControlEntry(raw: Rec): ControlEntry {
  return {
    id: str(raw, 'id') ?? '',
    secretNumber: str(raw, 'secretNumber', 'secretCode', 'code') ?? '',
    firstScore: num(raw, 'firstScore'),
    secondScore: num(raw, 'secondScore'),
    finalScore: num(raw, 'finalScore'),
    status: str(raw, 'status'),
    graceApplied: numOr(raw, 'graceApplied', 0),
    note: str(raw, 'note') ?? null,
  };
}

function toControlBatch(rawValue: unknown): ControlBatch {
  const raw = asRecord(unwrap(rawValue));
  const classRec = asRecord(raw.class);
  const subjectRec = asRecord(raw.subject);
  const examRec = asRecord(raw.exam);
  const componentRec = asRecord(raw.component);
  return {
    ...raw,
    id: str(raw, 'id') ?? '',
    classId: str(raw, 'classId') ?? str(classRec, 'id'),
    subjectId: str(raw, 'subjectId') ?? str(subjectRec, 'id'),
    examId: str(raw, 'examId') ?? str(examRec, 'id') ?? null,
    componentId: str(raw, 'componentId') ?? str(componentRec, 'id') ?? null,
    academicYearId: str(raw, 'academicYearId'),
    termId: str(raw, 'termId'),
    maxGrace: num(raw, 'maxGrace') ?? num(raw, 'graceMax'),
    graceMax: num(raw, 'graceMax') ?? num(raw, 'maxGrace'),
    passMark: num(raw, 'passMark') ?? num(raw, 'passScore'),
    passScore: num(raw, 'passScore') ?? num(raw, 'passMark'),
    maxScore: num(raw, 'maxScore'),
    status: str(raw, 'status'),
    className:
      str(raw, 'className') ?? str(classRec, 'nameAr', 'name') ?? null,
    subjectName:
      str(raw, 'subjectName') ?? str(subjectRec, 'nameAr', 'name') ?? null,
    examName: str(raw, 'examName') ?? str(examRec, 'nameAr', 'name') ?? null,
    componentName:
      str(raw, 'componentName') ??
      str(componentRec, 'nameAr', 'name') ??
      null,
    createdAt: str(raw, 'createdAt') ?? null,
  };
}

function serverMessageOf(error: unknown): string | undefined {
  const data = asRecord(asRecord(asRecord(error).response).data);
  const message = data.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (Array.isArray(message)) {
    const joined = message.filter((m) => typeof m === 'string').join('، ');
    return joined || undefined;
  }
  return undefined;
}

async function request<T>(call: () => Promise<{ data: unknown }>): Promise<T> {
  try {
    const response = await call();
    return response.data as T;
  } catch (error) {
    const status = asRecord(asRecord(error).response).status;
    const statusCode = typeof status === 'number' ? status : undefined;
    const message = serverMessageOf(error);
    if (statusCode === 404) {
      throw new AssessmentApiError('notAvailable', statusCode, message);
    }
    if (statusCode === 401 || statusCode === 403) {
      throw new AssessmentApiError('forbidden', statusCode, message);
    }
    if (statusCode === undefined) {
      throw new AssessmentApiError('network', undefined, message);
    }
    throw new AssessmentApiError('server', statusCode, message);
  }
}

/** JSON-string body so explicit nulls (score: null) survive the http client. */
function jsonBody(payload: unknown): string {
  return JSON.stringify(payload ?? {});
}

const jsonHeaders = { headers: { 'Content-Type': 'application/json' } };

export const assessmentApi = {
  // ------------------------------------------------------------- policies
  async listPolicies(): Promise<AssessmentPolicy[]> {
    const data = await request<unknown>(() =>
      httpClient.get('/assessment/policies'),
    );
    return asArray(data).map((raw) => toPolicy(raw));
  },

  async getPolicy(id: string): Promise<AssessmentPolicy> {
    const data = await request<unknown>(() =>
      httpClient.get(`/assessment/policies/${id}`),
    );
    return toPolicy(data);
  },

  async createPolicy(payload: SavePolicyPayload): Promise<AssessmentPolicy> {
    const data = await request<unknown>(() =>
      httpClient.post('/assessment/policies', jsonBody(payload), jsonHeaders),
    );
    return toPolicy(data);
  },

  async updatePolicy(
    id: string,
    payload: SavePolicyPayload,
  ): Promise<AssessmentPolicy> {
    const data = await request<unknown>(() =>
      httpClient.put(
        `/assessment/policies/${id}`,
        jsonBody(payload),
        jsonHeaders,
      ),
    );
    return toPolicy(data);
  },

  async copyPolicy(
    id: string,
    target: { academicYearId: string; termId: string; gradeLevelId: string },
  ): Promise<AssessmentPolicy> {
    const data = await request<unknown>(() =>
      httpClient.post(
        `/assessment/policies/${id}/copy`,
        jsonBody(target),
        jsonHeaders,
      ),
    );
    const policy = toPolicy(data);
    if (policy.id && policy.components.length === 0) {
      return this.getPolicy(policy.id);
    }
    return policy;
  },

  async listPolicyTemplates(): Promise<PolicyTemplate[]> {
    const data = await request<unknown>(() =>
      httpClient.get('/assessment/policy-templates'),
    );
    return asArray(data).map((raw) => ({
      key: str(raw, 'key') ?? '',
      nameAr: str(raw, 'nameAr') ?? str(raw, 'name') ?? '',
      name: str(raw, 'name') ?? null,
      passPercent: numOr(raw, 'passPercent', 50),
      secondRoundMaxFailed: numOr(raw, 'secondRoundMaxFailed', 0),
      components: asArray(raw.components).map(toComponent),
      bands: asArray(raw.bands).map(toBand),
    }));
  },

  async createPolicyFromTemplate(payload: {
    templateKey: string;
    academicYearId: string;
    termId: string;
    gradeLevelId: string;
  }): Promise<AssessmentPolicy> {
    const data = await request<unknown>(() =>
      httpClient.post(
        '/assessment/policies/from-template',
        jsonBody(payload),
        jsonHeaders,
      ),
    );
    const policy = toPolicy(data);
    // Some servers answer with only the created id; fetch the full policy.
    if (policy.id && policy.components.length === 0) {
      return this.getPolicy(policy.id);
    }
    return policy;
  },

  // --------------------------------------------------------------- matrix
  async getMatrix(context: MatrixContext): Promise<GradeMatrix> {
    const data = await request<unknown>(() =>
      httpClient.get('/assessment/matrix', { params: { ...context } }),
    );
    const raw = asRecord(unwrap(data));
    const policyRaw = raw.policy ? toPolicy(raw.policy) : null;
    const componentsRaw = asArray(raw.components);
    const components = (
      componentsRaw.length > 0
        ? componentsRaw.map(toComponent)
        : (policyRaw?.components ?? [])
    ).sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
    const classRec = asRecord(raw.class);
    const subjectRec = asRecord(raw.subject);
    const statsRec = asRecord(raw.stats);
    return {
      policy: policyRaw,
      classInfo: str(classRec, 'id')
        ? {
            id: str(classRec, 'id') as string,
            name: str(classRec, 'name'),
            nameAr: str(classRec, 'nameAr') ?? null,
          }
        : null,
      subject: str(subjectRec, 'id')
        ? {
            id: str(subjectRec, 'id') as string,
            name: str(subjectRec, 'name'),
            nameAr: str(subjectRec, 'nameAr') ?? null,
          }
        : null,
      students: asArray(raw.students).map((student) => ({
        id: str(student, 'id', 'studentId') ?? '',
        name: str(student, 'nameAr', 'name') ?? '',
        code: str(student, 'code', 'studentCode') ?? null,
      })),
      components,
      grades: asArray(raw.grades).map((grade) => ({
        studentId: str(grade, 'studentId') ?? '',
        componentId: str(grade, 'componentId') ?? '',
        score: num(grade, 'score'),
        isAbsent: bool(grade, 'isAbsent'),
        status: str(grade, 'status'),
      })),
      stats: {
        perComponent: asArray(statsRec.perComponent).map((stat) => ({
          componentId: str(stat, 'componentId') ?? '',
          average: num(stat, 'average'),
          highest: num(stat, 'highest'),
          lowest: num(stat, 'lowest'),
          passRatePercent: num(stat, 'passRatePercent'),
          missingCount: numOr(stat, 'missingCount', 0),
          absentCount: numOr(stat, 'absentCount', 0),
        })),
      },
    };
  },

  async saveMatrix(
    context: MatrixContext,
    entries: MatrixEntryPayload[],
  ): Promise<unknown> {
    return request<unknown>(() =>
      httpClient.put(
        '/assessment/matrix',
        jsonBody({ ...context, entries }),
        jsonHeaders,
      ),
    );
  },

  async submitMatrix(
    context: MatrixContext,
    force = false,
  ): Promise<SubmitMatrixResult> {
    const data = await request<unknown>(() =>
      httpClient.post(
        '/assessment/matrix/submit',
        jsonBody(force ? { ...context, force: true } : { ...context }),
        jsonHeaders,
      ),
    );
    const raw = asRecord(unwrap(data));
    const missing = asArray(raw.missing).map((item) => ({
      studentName: str(item, 'studentName', 'student') ?? '',
      componentName: str(item, 'componentName', 'component') ?? '',
    }));
    return {
      submitted: bool(raw, 'submitted'),
      missingCount: numOr(raw, 'missingCount', missing.length),
      missing,
    };
  },

  // -------------------------------------------------- approve / publish
  async approve(payload: {
    classId: string;
    academicYearId: string;
    termId: string;
    subjectId?: string;
  }): Promise<unknown> {
    return request<unknown>(() =>
      httpClient.post('/assessment/approve', jsonBody(payload), jsonHeaders),
    );
  },

  async publish(payload: {
    classId: string;
    academicYearId: string;
    termId: string;
    subjectId?: string;
  }): Promise<unknown> {
    return request<unknown>(() =>
      httpClient.post('/assessment/publish', jsonBody(payload), jsonHeaders),
    );
  },

  // -------------------------------------------------------------- results
  async getResults(context: {
    classId: string;
    academicYearId: string;
    termId: string;
  }): Promise<ClassResults> {
    const data = await request<unknown>(() =>
      httpClient.get('/assessment/results', { params: { ...context } }),
    );
    const raw = asRecord(unwrap(data));
    const summary = asRecord(raw.summary);
    return {
      students: asArray(raw.students).map((student) => ({
        studentId: str(student, 'studentId', 'id') ?? '',
        name: str(student, 'nameAr', 'name') ?? '',
        code: str(student, 'code', 'studentCode') ?? null,
        subjects: asArray(student.subjects).map((subject) => ({
          subjectId: str(subject, 'subjectId', 'id') ?? '',
          name: str(subject, 'name'),
          nameAr: str(subject, 'nameAr') ?? null,
          total: num(subject, 'total'),
          maxTotal: num(subject, 'maxTotal'),
          percent: num(subject, 'percent'),
          band: bandLabel(subject.band),
          passed:
            typeof subject.passed === 'boolean' ? subject.passed : null,
          countsInTotal: bool(subject, 'countsInTotal', true),
          missingComponents: nameList(subject.missingComponents),
        })),
        total: num(student, 'total'),
        maxTotal: num(student, 'maxTotal'),
        percent: num(student, 'percent'),
        band: bandLabel(student.band),
        rank: num(student, 'rank'),
        status: str(student, 'status') ?? '',
        failedSubjects: nameList(student.failedSubjects),
      })),
      summary: {
        studentsCount: numOr(summary, 'studentsCount', 0),
        passCount: numOr(summary, 'passCount', 0),
        secondRoundCount: numOr(summary, 'secondRoundCount', 0),
        failCount: numOr(summary, 'failCount', 0),
        incompleteCount: numOr(summary, 'incompleteCount', 0),
        averagePercent: num(summary, 'averagePercent'),
      },
      missing: asArray(raw.missing).map((item) => ({
        studentName: str(item, 'studentName', 'student') ?? '',
        subjectName: str(item, 'subjectName', 'subject') ?? '',
        componentName: str(item, 'componentName', 'component') ?? '',
      })),
    };
  },

  // --------------------------------------------------------- certificates
  async publishCertificates(context: {
    classId: string;
    academicYearId: string;
    termId: string;
  }): Promise<PublishCertificatesResult> {
    const data = await request<unknown>(() =>
      httpClient.post(
        '/assessment/certificates/publish',
        jsonBody(context),
        jsonHeaders,
      ),
    );
    const raw = asRecord(unwrap(data));
    const certificates = asArray(raw.certificates).map(toCertificateSummary);
    return {
      created: numOr(raw, 'created', certificates.length),
      certificates,
    };
  },

  async listCertificates(context: {
    classId: string;
    academicYearId: string;
    termId: string;
  }): Promise<CertificateSummary[]> {
    const data = await request<unknown>(() =>
      httpClient.get('/assessment/certificates', { params: { ...context } }),
    );
    const raw = asRecord(unwrap(data));
    const list = Array.isArray(unwrap(data))
      ? asArray(data)
      : asArray(raw.certificates);
    return list.map(toCertificateSummary);
  },

  async getCertificate(id: string): Promise<CertificateDetail> {
    const data = await request<unknown>(() =>
      httpClient.get(`/assessment/certificates/${id}`),
    );
    const raw = asRecord(unwrap(data));
    const school = asRecord(raw.school);
    const student = asRecord(raw.student);
    return {
      id: str(raw, 'id') ?? id,
      version: numOr(raw, 'version', 1),
      publishedAt: str(raw, 'publishedAt') ?? null,
      school: {
        name: str(school, 'name'),
        nameAr: str(school, 'nameAr') ?? null,
        logoUrl: str(school, 'logoUrl') ?? null,
      },
      student: {
        name: str(student, 'nameAr', 'name') ?? '',
        code: str(student, 'code', 'studentCode') ?? null,
      },
      className: str(raw, 'className') ?? null,
      gradeLevelName: str(raw, 'gradeLevelName') ?? null,
      academicYearName: str(raw, 'academicYearName') ?? null,
      termName: str(raw, 'termName') ?? null,
      subjects: asArray(raw.subjects).map((subject) => ({
        name: str(subject, 'name'),
        nameAr: str(subject, 'nameAr') ?? null,
        total: num(subject, 'total'),
        maxTotal: num(subject, 'maxTotal'),
        percent: num(subject, 'percent'),
        band: bandLabel(subject.band),
        passed: typeof subject.passed === 'boolean' ? subject.passed : null,
        countsInTotal: bool(subject, 'countsInTotal', true),
      })),
      total: num(raw, 'total'),
      maxTotal: num(raw, 'maxTotal'),
      percent: num(raw, 'percent'),
      band: bandLabel(raw.band),
      rank: num(raw, 'rank'),
      status: str(raw, 'status') ?? '',
    };
  },

  // -------------------------------------------------------------- control
  async listControlBatches(): Promise<ControlBatch[]> {
    const data = await request<unknown>(() =>
      httpClient.get('/assessment/control/batches'),
    );
    const raw = asRecord(unwrap(data));
    const list = Array.isArray(unwrap(data)) ? asArray(data) : asArray(raw.batches);
    return list.map((batch) => toControlBatch(batch));
  },

  async createControlBatch(
    payload: CreateControlBatchPayload,
  ): Promise<ControlBatch> {
    const data = await request<unknown>(() =>
      httpClient.post(
        '/assessment/control/batches',
        jsonBody(payload),
        jsonHeaders,
      ),
    );
    const raw = asRecord(unwrap(data));
    return toControlBatch(raw.batch ?? raw);
  },

  async getControlBatch(id: string): Promise<ControlBatchDetail> {
    const data = await request<unknown>(() =>
      httpClient.get(`/assessment/control/batches/${id}`),
    );
    const raw = asRecord(unwrap(data));
    return {
      batch: toControlBatch(raw.batch ?? raw),
      entries: asArray(raw.entries).map(toControlEntry),
    };
  },

  async generateSecrets(id: string): Promise<unknown> {
    return request<unknown>(() =>
      httpClient.post(
        `/assessment/control/batches/${id}/generate-secrets`,
        jsonBody({}),
        jsonHeaders,
      ),
    );
  },

  async saveControlScore(
    batchId: string,
    entryId: string,
    which: 'first' | 'second',
    score: number,
  ): Promise<unknown> {
    return request<unknown>(() =>
      httpClient.put(
        `/assessment/control/batches/${batchId}/entries/${entryId}/${which}`,
        jsonBody({ score }),
        jsonHeaders,
      ),
    );
  },

  async resolveControlEntry(
    batchId: string,
    entryId: string,
    score: number,
    note?: string,
  ): Promise<unknown> {
    return request<unknown>(() =>
      httpClient.post(
        `/assessment/control/batches/${batchId}/entries/${entryId}/resolve`,
        jsonBody(note ? { score, note } : { score }),
        jsonHeaders,
      ),
    );
  },

  async applyGrace(id: string): Promise<Rec> {
    const data = await request<unknown>(() =>
      httpClient.post(
        `/assessment/control/batches/${id}/apply-grace`,
        jsonBody({}),
        jsonHeaders,
      ),
    );
    return asRecord(unwrap(data));
  },

  async finalizeControlBatch(id: string): Promise<unknown> {
    return request<unknown>(() =>
      httpClient.post(
        `/assessment/control/batches/${id}/finalize`,
        jsonBody({}),
        jsonHeaders,
      ),
    );
  },

  async getControlSheet(id: string): Promise<ControlEntry[]> {
    const data = await request<unknown>(() =>
      httpClient.get(`/assessment/control/batches/${id}/sheet`),
    );
    const raw = asRecord(unwrap(data));
    const list = Array.isArray(unwrap(data))
      ? asArray(data)
      : asArray(raw.entries).length > 0
        ? asArray(raw.entries)
        : asArray(raw.rows);
    return list.map(toControlEntry);
  },
};
