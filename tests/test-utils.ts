import type { CreatePatientInput, Patient, Priority } from "../src/models/patient.js";

export function createInput(
  overrides: Partial<CreatePatientInput> = {},
): CreatePatientInput {
  return {
    name: "Maria da Silva",
    age: 40,
    cpf: "529.982.247-25",
    symptoms: ["dor leve"],
    priority: "GREEN",
    ...overrides,
  };
}

export function patientFixture(
  id: string,
  priority: Priority,
  arrivalDate: string,
  overrides: Partial<Patient> = {},
): Patient {
  return {
    id,
    name: `Paciente ${id}`,
    age: 30,
    cpf: id === "one" ? "52998224725" : "11144477735",
    symptoms: ["dor leve"],
    arrivalDate: new Date(arrivalDate),
    priority,
    status: "WAITING",
    ...overrides,
  };
}
