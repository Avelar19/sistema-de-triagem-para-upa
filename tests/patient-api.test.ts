import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  loadPatientsFromApi,
  sendReportToApi,
  serializeReport,
} from "../src/api/patient-api.js";
import { StatisticsService } from "../src/services/statistics-service.js";
import type { AttendanceReport } from "../src/models/patient.js";

async function writeTempJson(content: unknown): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "triage-test-"));
  const file = join(directory, "data.json");
  await writeFile(file, JSON.stringify(content), "utf8");
  return file;
}

function externalPatient(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "ext-001",
    name: "Paciente Externo",
    age: 30,
    cpf: "52998224725",
    symptoms: ["dor leve"],
    arrivalDate: "2026-01-01T10:00:00.000Z",
    priority: "GREEN",
    status: "WAITING",
    attended: false,
    ...overrides,
  };
}

test("carrega pacientes do JSON e converte datas", async () => {
  const patients = await loadPatientsFromApi(undefined, 0);
  assert.equal(patients.length, 8);
  assert.ok(patients[0]?.arrivalDate instanceof Date);
});

test("rejeita resposta externa inválida de forma controlada", async () => {
  const file = await writeTempJson([{ id: "incompleto" }]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Paciente inválido/);
});

test("trata arquivo JSON malformado", async () => {
  const directory = await mkdtemp(join(tmpdir(), "triage-test-"));
  const file = join(directory, "broken.json");
  await writeFile(file, "{", "utf8");
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Falha ao carregar/);
});

test("rejeita registro externo com ID vazio ou somente espaços", async () => {
  const file = await writeTempJson([externalPatient({ id: "" })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /ID é obrigatório/);

  const fileBlank = await writeTempJson([externalPatient({ id: "   " })]);
  await assert.rejects(() => loadPatientsFromApi(fileBlank, 0), /ID é obrigatório/);
});

test("rejeita registro externo com sintomas contendo apenas espaços", async () => {
  const file = await writeTempJson([externalPatient({ symptoms: ["   ", "\t"] })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /sintomas/i);
});

test("rejeita registro externo com lista de sintomas vazia", async () => {
  const file = await writeTempJson([externalPatient({ symptoms: [] })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /sintomas/i);
});

test("rejeita registro externo com prioridade e status desconhecidos", async () => {
  const filePriority = await writeTempJson([externalPatient({ priority: "PURPLE" })]);
  await assert.rejects(() => loadPatientsFromApi(filePriority, 0), /Prioridade desconhecida/);

  const fileStatus = await writeTempJson([externalPatient({ status: "UNKNOWN" })]);
  await assert.rejects(() => loadPatientsFromApi(fileStatus, 0), /Status desconhecido/);
});

test("rejeita registro externo com data de chegada inválida", async () => {
  const file = await writeTempJson([externalPatient({ arrivalDate: "não é uma data" })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Data de chegada/);
});

test("rejeita registro externo com combinação contraditória entre status e attended", async () => {
  const file = await writeTempJson([
    externalPatient({ status: "ATTENDED", attended: false }),
  ]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /contraditória/);
});

test("rejeita o lote inteiro quando um dos registros é inválido", async () => {
  const file = await writeTempJson([
    externalPatient({ id: "ext-001" }),
    externalPatient({ id: "ext-002", cpf: "cpf-invalido" }),
  ]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Paciente inválido no índice 1/);
});

test("rejeita registro externo com nome inválido", async () => {
  const file = await writeTempJson([externalPatient({ name: "Maria 2" })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Nome inválido/);
});

test("rejeita registro externo com idade inválida", async () => {
  const file = await writeTempJson([externalPatient({ age: -5 })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Idade inválida/);
});

test("rejeita registro externo com CPF inválido", async () => {
  const file = await writeTempJson([externalPatient({ cpf: "111.111.111-11" })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /CPF inválido/);
});

test("rejeita registro externo com telefone inválido", async () => {
  const file = await writeTempJson([externalPatient({ phone: "123" })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Telefone inválido/);
});

test("rejeita registro externo com e-mail inválido", async () => {
  const file = await writeTempJson([externalPatient({ email: "sem-arroba" })]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /E-mail inválido/);
});

test("rejeita registro externo com campo obrigatório ausente", async () => {
  const patient = externalPatient();
  delete patient.name;
  const file = await writeTempJson([patient]);
  await assert.rejects(() => loadPatientsFromApi(file, 0), /Nome inválido/);
});

test("rejeita registro externo com tipos incorretos em campos obrigatórios", async (t) => {
  const cases: Array<{ field: string; value: unknown; expected: RegExp }> = [
    { field: "id", value: 123, expected: /ID é obrigatório/ },
    { field: "name", value: 123, expected: /Nome inválido/ },
    { field: "age", value: "30", expected: /Idade inválida/ },
    { field: "symptoms", value: "dor leve", expected: /sintomas/i },
    { field: "arrivalDate", value: true, expected: /Data de chegada/ },
    { field: "priority", value: 5, expected: /Prioridade desconhecida/ },
    { field: "status", value: { value: "WAITING" }, expected: /Status desconhecido/ },
  ];

  for (const { field, value, expected } of cases) {
    await t.test(`campo ${field} com tipo incorreto`, async () => {
      const file = await writeTempJson([externalPatient({ [field]: value })]);
      await assert.rejects(() => loadPatientsFromApi(file, 0), expected);
    });
  }
});

test("serializeReport produz um JSON válido que reconstrói o relatório original", () => {
  const report = new StatisticsService().generateReport([]);
  const payload = serializeReport(report);

  assert.equal(typeof payload, "string");
  const parsed: AttendanceReport = JSON.parse(payload);
  assert.equal(parsed.total, report.total);
  assert.equal(parsed.waiting, report.waiting);
  assert.equal(parsed.attended, report.attended);
  assert.equal(parsed.text, report.text);
  assert.equal(parsed.queueDescription, report.queueDescription);
  assert.deepEqual(parsed.byPriority, report.byPriority);
});

test("envia relatório de forma assíncrona usando o payload serializado real", async () => {
  const report = new StatisticsService().generateReport([]);
  const expectedBytes = serializeReport(report).length;

  const response = await sendReportToApi(report, 0);
  assert.equal(response.success, true);
  assert.ok(response.sentAt);
  assert.match(response.message, new RegExp(`${expectedBytes} bytes`));
});

test("retorna falha tipada para relatório inconsistente", async () => {
  const report = { ...new StatisticsService().generateReport([]), total: -1 };
  const response = await sendReportToApi(report, 0);
  assert.equal(response.success, false);
  assert.match(response.message, /inconsistente/);
});
