import test from "node:test";
import assert from "node:assert/strict";
import {
  classifyRisk,
  getStatusMessage,
} from "../src/services/classification-service.js";

test("classifica sintomas nos cinco níveis simulados", () => {
  assert.equal(classifyRisk(["paciente inconsciente"]), "RED");
  assert.equal(classifyRisk(["dor muito forte"]), "ORANGE");
  assert.equal(classifyRisk(["febre alta"]), "YELLOW");
  assert.equal(classifyRisk(["tosse"]), "GREEN");
  assert.equal(classifyRisk(["renovação de receita"]), "BLUE");
});

test("prevalece o sintoma de maior prioridade", () => {
  assert.equal(classifyRisk(["tosse", "sangramento intenso"]), "RED");
});

test("eleva a classificação simulada nos extremos de idade", () => {
  assert.equal(classifyRisk(["febre alta"], 1), "ORANGE");
  assert.equal(classifyRisk(["tosse"], 80), "YELLOW");
});

test("ts-pattern produz mensagem exaustiva para todos os status", () => {
  assert.equal(getStatusMessage("WAITING"), "Paciente aguardando atendimento");
  assert.equal(getStatusMessage("IN_ATTENDANCE"), "Paciente em atendimento");
  assert.equal(getStatusMessage("ATTENDED"), "Paciente atendido");
  assert.equal(getStatusMessage("CANCELLED"), "Atendimento cancelado");
});
