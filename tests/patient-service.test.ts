import test from "node:test";
import assert from "node:assert/strict";
import { PatientService } from "../src/services/patient-service.js";
import type { Patient } from "../src/models/patient.js";
import { createInput, patientFixture } from "./test-utils.js";

/**
 * Constrói um paciente semanticamente inválido para exercitar a validação
 * em tempo de execução de `addMany()`. O `unknown` intermediário simula um
 * consumidor JavaScript (ou uma tipagem contornada) entregando dados que a
 * tipagem estática normalmente impediria.
 */
function semanticallyInvalidPatient(overrides: Record<string, unknown>): Patient {
  const base: Record<string, unknown> = {
    ...patientFixture("invalid", "GREEN", "2026-01-01T09:00:00Z"),
    ...overrides,
  };
  return base as unknown as Patient;
}

test("cadastra paciente válido e gera identificador", () => {
  const service = new PatientService();
  const patient = service.create(createInput());
  assert.ok(patient.id);
  assert.equal(patient.status, "WAITING");
});

test("rejeita cadastro com nome vazio", () => {
  assert.throws(() => new PatientService().create(createInput({ name: "" })), /Nome/);
});

test("rejeita cadastro com idade inválida", () => {
  assert.throws(() => new PatientService().create(createInput({ age: -2 })), /Idade/);
});

test("rejeita CPF inválido", () => {
  assert.throws(
    () => new PatientService().create(createInput({ cpf: "123.123.123-12" })),
    /CPF/,
  );
});

test("rejeita e-mail e telefone inválidos", () => {
  const service = new PatientService();
  assert.throws(() => service.create(createInput({ email: "inválido" })), /E-mail/);
  assert.throws(() => service.create(createInput({ phone: "123" })), /Telefone/);
});

test("busca por CPF com ou sem pontuação", () => {
  const service = new PatientService();
  const created = service.create(createInput());
  assert.equal(service.findByCpf("52998224725")?.id, created.id);
});

test("retorna undefined ao buscar CPF inexistente", () => {
  const service = new PatientService();
  assert.equal(service.findByCpf("52998224725"), undefined);
});

test("atualiza de forma imutável e marca como atendido", () => {
  const service = new PatientService();
  const original = service.create(createInput());
  const updated = service.update(original.id, { name: "Marina Souza" });
  assert.equal(original.name, "Maria da Silva");
  assert.equal(updated.name, "Marina Souza");
  assert.equal(service.markAsAttended(original.id).status, "ATTENDED");
});

test("retorna undefined ao consultar paciente inexistente", () => {
  const service = new PatientService();
  assert.equal(service.getById("id-inexistente"), undefined);
});

test("rejeita atualização de paciente inexistente", () => {
  const service = new PatientService();
  assert.throws(
    () => service.update("id-inexistente", { name: "Novo Nome" }),
    /não encontrado/,
  );
});

test("rejeita cadastro com CPF já cadastrado", () => {
  const service = new PatientService();
  service.create(createInput());
  assert.throws(
    () => service.create(createInput({ name: "Outra Pessoa" })),
    /CPF já cadastrado/,
  );
});

test("listPatients sem prioridade retorna todos e com prioridade filtra", () => {
  const service = new PatientService();
  service.create(createInput({ priority: "RED" }));
  service.create(createInput({ cpf: "11144477735", priority: "GREEN" }));
  assert.equal(service.listPatients().length, 2);
  assert.deepEqual(
    service.listPatients("RED").map((patient) => patient.priority),
    ["RED"],
  );
});

test("addMany importa lote válido de forma atômica", () => {
  const service = new PatientService();
  const added = service.addMany([
    patientFixture("batch-one", "GREEN", "2026-01-01T09:00:00Z", { cpf: "52998224725" }),
    patientFixture("batch-two", "RED", "2026-01-01T09:00:00Z", { cpf: "11144477735" }),
  ]);
  assert.equal(added.length, 2);
  assert.equal(service.listAll().length, 2);
});

test("addMany rejeita IDs duplicados dentro do próprio lote e não adiciona nada", () => {
  const service = new PatientService();
  assert.throws(
    () =>
      service.addMany([
        patientFixture("dup", "GREEN", "2026-01-01T09:00:00Z"),
        patientFixture("dup", "RED", "2026-01-01T09:05:00Z"),
      ]),
    /ID duplicado/,
  );
  assert.equal(service.listAll().length, 0);
});

test("addMany rejeita CPFs duplicados dentro do próprio lote e não adiciona nada", () => {
  const service = new PatientService();
  assert.throws(
    () =>
      service.addMany([
        patientFixture("one", "GREEN", "2026-01-01T09:00:00Z", { cpf: "52998224725" }),
        patientFixture("two", "RED", "2026-01-01T09:05:00Z", { cpf: "529.982.247-25" }),
      ]),
    /CPF duplicado/,
  );
  assert.equal(service.listAll().length, 0);
});

test("addMany rejeita ID já existente no sistema e não adiciona nada do lote", () => {
  const service = new PatientService();
  service.addMany([
    patientFixture("existing", "GREEN", "2026-01-01T09:00:00Z", { cpf: "52998224725" }),
  ]);
  assert.throws(
    () =>
      service.addMany([
        patientFixture("new-one", "RED", "2026-01-01T09:10:00Z", { cpf: "11144477735" }),
        patientFixture("existing", "YELLOW", "2026-01-01T09:15:00Z", { cpf: "52998224725" }),
      ]),
    /ID já cadastrado/,
  );
  assert.equal(service.listAll().length, 1);
});

test("addMany rejeita CPF já existente no sistema e não adiciona nada do lote", () => {
  const service = new PatientService();
  service.addMany([
    patientFixture("existing", "GREEN", "2026-01-01T09:00:00Z", { cpf: "52998224725" }),
  ]);
  assert.throws(
    () =>
      service.addMany([
        patientFixture("new-one", "RED", "2026-01-01T09:10:00Z", { cpf: "529.982.247-25" }),
      ]),
    /CPF já cadastrado/,
  );
  assert.equal(service.listAll().length, 1);
});

test("addMany rejeita pacientes semanticamente inválidos chamados diretamente", async (t) => {
  const cases: Array<{ description: string; overrides: Record<string, unknown> }> = [
    { description: "ID vazio", overrides: { id: "" } },
    { description: "ID somente espaços", overrides: { id: "   " } },
    { description: "nome inválido", overrides: { name: "123" } },
    { description: "idade inválida", overrides: { age: -5 } },
    { description: "CPF inválido", overrides: { cpf: "111.111.111-11" } },
    { description: "telefone inválido", overrides: { phone: "123" } },
    { description: "e-mail inválido", overrides: { email: "invalido" } },
    { description: "sintomas vazios", overrides: { symptoms: [] } },
    { description: "sintoma somente espaços", overrides: { symptoms: ["   "] } },
    { description: "prioridade inválida em tempo de execução", overrides: { priority: "PURPLE" } },
    { description: "status inválido em tempo de execução", overrides: { status: "UNKNOWN" } },
    { description: "data de chegada inválida", overrides: { arrivalDate: new Date("data-invalida") } },
    { description: "tipo incorreto no campo idade", overrides: { age: "30" } },
  ];

  for (const { description, overrides } of cases) {
    await t.test(description, () => {
      const service = new PatientService();
      assert.throws(
        () => service.addMany([semanticallyInvalidPatient(overrides)]),
        /inválido/,
        description,
      );
      assert.equal(service.listAll().length, 0, description);
    });
  }
});

test("addMany rejeita o lote inteiro quando um paciente válido é seguido de um inválido", () => {
  const service = new PatientService();
  const valid = patientFixture("valid-one", "GREEN", "2026-01-01T09:00:00Z", {
    cpf: "52998224725",
  });
  const invalid = semanticallyInvalidPatient({
    id: "invalid-two",
    cpf: "11144477735",
    name: "",
  });
  assert.throws(() => service.addMany([valid, invalid]), /inválido/);
  assert.equal(service.listAll().length, 0);
});
