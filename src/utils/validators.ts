import type {
  CreatePatientInput,
  Patient,
  PatientStatus,
} from "../models/patient.js";
import { isPriority } from "../constants/priorities.js";

const NAME_REGEX = /^[\p{L}](?:[\p{L}\s.'-]*[\p{L}.])?$/u;
const CPF_FORMAT_REGEX = /^(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})$/;
const PHONE_REGEX = /^(?:\+55\s?)?(?:\(?\d{2}\)?\s?)?9?\d{4}[-\s]?\d{4}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateName = (name: string): boolean =>
  name.trim().length >= 2 && NAME_REGEX.test(name.trim());

export function validateCpf(cpf: string): boolean {
  if (!CPF_FORMAT_REGEX.test(cpf)) return false;
  const digits = cpf.replace(/\D/g, "");
  if (/^(\d)\1{10}$/.test(digits)) return false;

  const calculateDigit = (length: number): number => {
    let sum = 0;
    for (let index = 0; index < length; index += 1) {
      sum += Number(digits[index]) * (length + 1 - index);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return (
    calculateDigit(9) === Number(digits[9]) &&
    calculateDigit(10) === Number(digits[10])
  );
}

export const validatePhone = (phone: string): boolean =>
  PHONE_REGEX.test(phone.trim());

export const validateEmail = (email: string): boolean =>
  EMAIL_REGEX.test(email.trim());

export const validateAge = (age: number): boolean =>
  Number.isInteger(age) && age >= 0 && age <= 130;

const PATIENT_STATUSES: readonly PatientStatus[] = [
  "WAITING",
  "IN_ATTENDANCE",
  "ATTENDED",
  "CANCELLED",
];

export function validateCreatePatient(input: CreatePatientInput): void {
  if (!validateName(input.name)) throw new Error("Nome inválido.");
  if (!validateAge(input.age)) throw new Error("Idade inválida.");
  if (!validateCpf(input.cpf)) throw new Error("CPF inválido.");
  if (input.phone && !validatePhone(input.phone)) throw new Error("Telefone inválido.");
  if (input.email && !validateEmail(input.email)) throw new Error("E-mail inválido.");
  if (!input.symptoms.some((symptom) => symptom.trim().length > 0)) {
    throw new Error("Informe pelo menos um sintoma.");
  }
  if (!isPriority(input.priority)) throw new Error("Prioridade inválida.");
}

export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function isSymptomList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((symptom) => typeof symptom === "string" && symptom.trim().length > 0)
  );
}

export function isParsableDate(value: unknown): value is string | Date {
  const date = value instanceof Date ? value : typeof value === "string" ? new Date(value) : undefined;
  return date instanceof Date && !Number.isNaN(date.getTime());
}

export function isPatientStatus(value: unknown): value is PatientStatus {
  return typeof value === "string" && PATIENT_STATUSES.some((status) => status === value);
}

/**
 * Alguns sistemas externos ainda enviam o campo legado `attended` junto do
 * `status`. Como o modelo interno usa somente `status` como fonte de
 * verdade, essa checagem apenas garante que, se o campo vier presente, ele
 * não contradiga o `status` antes de ser descartado na conversão.
 */
export function isConsistentAttendedFlag(status: PatientStatus, attended: unknown): boolean {
  if (attended === undefined) return true;
  return typeof attended === "boolean" && attended === (status === "ATTENDED");
}

/**
 * Assert central de sanidade para `Patient`, reutilizada por `PatientService`
 * (dados que chegam diretamente ao serviço, contornando a tipagem estática)
 * e indiretamente pela API simulada (via `isValidPatient`). Mantém uma única
 * regra de validação semântica de paciente em todo o projeto.
 */
export function assertValidPatient(value: unknown, context = "Paciente"): asserts value is Patient {
  if (!isValidPatient(value)) {
    throw new Error(`${context} inválido: dados obrigatórios ausentes ou incorretos.`);
  }
}

export function isValidPatient(value: unknown): value is Patient {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    isNonEmptyString(item.id) &&
    typeof item.name === "string" &&
    validateName(item.name) &&
    typeof item.age === "number" &&
    validateAge(item.age) &&
    typeof item.cpf === "string" &&
    validateCpf(item.cpf) &&
    isSymptomList(item.symptoms) &&
    item.arrivalDate instanceof Date &&
    !Number.isNaN(item.arrivalDate.getTime()) &&
    typeof item.priority === "string" &&
    isPriority(item.priority) &&
    isPatientStatus(item.status) &&
    (item.phone === undefined ||
      (typeof item.phone === "string" && validatePhone(item.phone))) &&
    (item.email === undefined ||
      (typeof item.email === "string" && validateEmail(item.email)))
  );
}
