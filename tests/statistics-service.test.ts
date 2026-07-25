import test from "node:test";
import assert from "node:assert/strict";
import { StatisticsService } from "../src/services/statistics-service.js";
import { patientFixture } from "./test-utils.js";

const patients = [
  patientFixture("one", "RED", "2026-01-01T10:00:00Z", { age: 20 }),
  patientFixture("two", "GREEN", "2026-01-01T09:00:00Z", {
    age: 40,
    status: "ATTENDED",
  }),
];

test("conta e filtra pacientes por prioridade", () => {
  const statistics = new StatisticsService();
  assert.equal(statistics.countByPriority(patients).RED, 1);
  assert.equal(statistics.listByPriority(patients, "GREEN").length, 1);
  assert.equal(statistics.hasRedPriority(patients), true);
});

test("calcula idade média e percentual atendido", () => {
  const report = new StatisticsService().generateReport(patients);
  assert.equal(report.averageAge, 30);
  assert.equal(report.attendedPercentage, 50);
});

test("encontra quem aguarda há mais tempo e descreve fila com join", () => {
  const statistics = new StatisticsService();
  const waiting = [
    patientFixture("one", "YELLOW", "2026-01-01T10:00:00Z"),
    patientFixture("two", "GREEN", "2026-01-01T09:00:00Z"),
  ];
  assert.equal(statistics.findLongestWaiting(waiting)?.id, "two");
  assert.match(statistics.describeQueue(waiting), /1º.*\| 2º/);
});

test("gera relatório consolidado inclusive para lista vazia", () => {
  const statistics = new StatisticsService();
  const report = statistics.generateReport(patients);
  assert.match(report.text, /Total de pacientes: 2/);
  assert.match(report.text, /Prioridade vermelha: 1/);
  assert.equal(statistics.generateReport([]).averageAge, 0);
});
