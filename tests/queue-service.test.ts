import test from "node:test";
import assert from "node:assert/strict";
import { PatientService } from "../src/services/patient-service.js";
import { PriorityHistoryService } from "../src/services/priority-history-service.js";
import { QueueService } from "../src/services/queue-service.js";
import { patientFixture } from "./test-utils.js";

function setupQueue(): {
  patients: PatientService;
  history: PriorityHistoryService;
  queue: QueueService;
} {
  const patients = new PatientService([
    patientFixture("one", "GREEN", "2026-01-01T10:00:00Z"),
    patientFixture("two", "RED", "2026-01-01T10:10:00Z"),
  ]);
  const history = new PriorityHistoryService();
  const queue = new QueueService(patients, history);
  queue.add("one");
  queue.add("two");
  return { patients, history, queue };
}

test("ordena a fila pela maior prioridade", () => {
  const { queue } = setupQueue();
  assert.deepEqual(queue.list().map((patient) => patient.id), ["two", "one"]);
});

test("desempata pela chegada mais antiga", () => {
  const patients = new PatientService([
    patientFixture("one", "YELLOW", "2026-01-01T10:00:00Z"),
    patientFixture("two", "YELLOW", "2026-01-01T09:00:00Z"),
  ]);
  const queue = new QueueService(patients, new PriorityHistoryService());
  queue.add("one");
  queue.add("two");
  assert.equal(queue.getNext()?.id, "two");
  assert.equal(queue.getPosition("one"), 2);
});

test("mantém a ordem de chegada na fila quando prioridade e data de chegada são iguais", () => {
  const patients = new PatientService([
    patientFixture("one", "YELLOW", "2026-01-01T10:00:00Z"),
    patientFixture("two", "YELLOW", "2026-01-01T10:00:00Z"),
  ]);
  const queue = new QueueService(patients, new PriorityHistoryService());
  queue.add("two");
  queue.add("one");
  assert.deepEqual(queue.list().map((patient) => patient.id), ["two", "one"]);
});

test("inicia e finaliza o atendimento removendo da fila ativa", () => {
  const { queue } = setupQueue();
  const started = queue.startNext();
  assert.equal(started?.status, "IN_ATTENDANCE");
  assert.equal(queue.list().some((patient) => patient.id === started?.id), false);
  assert.equal(queue.finish(started?.id ?? "").status, "ATTENDED");
});

test("startNext retorna undefined quando a fila está vazia", () => {
  const patients = new PatientService();
  const queue = new QueueService(patients, new PriorityHistoryService());
  assert.equal(queue.startNext(), undefined);
  assert.equal(queue.getNext(), undefined);
});

test("adicionar o mesmo paciente duas vezes não duplica a fila", () => {
  const { queue } = setupQueue();
  queue.add("one");
  queue.add("one");
  assert.equal(queue.list().filter((patient) => patient.id === "one").length, 1);
});

test("operações de fila com paciente inexistente lançam erro", () => {
  const { queue } = setupQueue();
  assert.throws(() => queue.add("id-inexistente"), /não encontrado/);
  assert.throws(() => queue.finish("id-inexistente"), /não encontrado/);
  assert.throws(
    () => queue.changePriority("id-inexistente", "RED", "motivo"),
    /não encontrado/,
  );
});

test("remove automaticamente paciente cancelado", () => {
  const { queue } = setupQueue();
  queue.cancel("one");
  assert.equal(queue.list().some((patient) => patient.id === "one"), false);
});

test("altera prioridade, reorganiza e registra histórico", () => {
  const { queue, history } = setupQueue();
  queue.changePriority("one", "RED", "Piora observada");
  assert.equal(queue.list()[0]?.id, "one");
  assert.equal(history.listByPatient("one")[0]?.reason, "Piora observada");
});

test("impede alteração de prioridade sem justificativa", () => {
  const { queue } = setupQueue();
  assert.throws(() => queue.changePriority("one", "BLUE", ""), /justificativa/);
});

test("impede alteração de prioridade de paciente inexistente", () => {
  const { queue } = setupQueue();
  assert.throws(
    () => queue.changePriority("id-inexistente", "RED", "motivo"),
    /não encontrado/,
  );
});

test("impede alteração de prioridade de paciente em atendimento e preserva paciente, fila e histórico", () => {
  const { queue, patients, history } = setupQueue();
  const started = queue.startNext();
  const patientId = started?.id ?? "";
  assert.equal(started?.status, "IN_ATTENDANCE");

  const priorityBefore = patients.getById(patientId)?.priority;
  const statusBefore = patients.getById(patientId)?.status;
  const queueBefore = queue.list().map((patient) => patient.id);
  const historyBefore = history.listByPatient(patientId);

  assert.throws(
    () => queue.changePriority(patientId, "BLUE", "tentativa indevida"),
    /Somente pacientes aguardando/,
  );

  const patientAfter = patients.getById(patientId);
  assert.equal(patientAfter?.priority, priorityBefore);
  assert.equal(patientAfter?.status, statusBefore);
  assert.deepEqual(queue.list().map((patient) => patient.id), queueBefore);
  assert.deepEqual(history.listByPatient(patientId), historyBefore);
});

test("impede alteração de prioridade de paciente já atendido e preserva paciente, fila e histórico", () => {
  const { queue, patients, history } = setupQueue();
  const started = queue.startNext();
  const finished = queue.finish(started?.id ?? "");
  const patientId = finished.id;
  assert.equal(finished.status, "ATTENDED");

  const priorityBefore = patients.getById(patientId)?.priority;
  const queueBefore = queue.list().map((patient) => patient.id);
  const historyBefore = history.listByPatient(patientId);

  assert.throws(
    () => queue.changePriority(patientId, "BLUE", "tentativa indevida"),
    /Somente pacientes aguardando/,
  );

  const patientAfter = patients.getById(patientId);
  assert.equal(patientAfter?.priority, priorityBefore);
  assert.equal(patientAfter?.status, "ATTENDED");
  assert.deepEqual(queue.list().map((patient) => patient.id), queueBefore);
  assert.deepEqual(history.listByPatient(patientId), historyBefore);
});

test("impede alteração de prioridade de paciente cancelado e preserva paciente, fila e histórico", () => {
  const { queue, patients, history } = setupQueue();
  const cancelled = queue.cancel("one");
  const patientId = cancelled.id;
  assert.equal(cancelled.status, "CANCELLED");

  const priorityBefore = patients.getById(patientId)?.priority;
  const queueBefore = queue.list().map((patient) => patient.id);
  const historyBefore = history.listByPatient(patientId);

  assert.throws(
    () => queue.changePriority(patientId, "BLUE", "tentativa indevida"),
    /Somente pacientes aguardando/,
  );

  const patientAfter = patients.getById(patientId);
  assert.equal(patientAfter?.priority, priorityBefore);
  assert.equal(patientAfter?.status, "CANCELLED");
  assert.deepEqual(queue.list().map((patient) => patient.id), queueBefore);
  assert.deepEqual(history.listByPatient(patientId), historyBefore);
});
