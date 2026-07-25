import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type {
  ApiResponse,
  AttendanceReport,
  Patient,
  PatientStatus,
  Priority,
} from "../models/patient.js";
import { isPriority } from "../constants/priorities.js";
import {
  isConsistentAttendedFlag,
  isNonEmptyString,
  isParsableDate,
  isPatientStatus,
  isSymptomList,
  isValidPatient,
  validateAge,
  validateCpf,
  validateEmail,
  validateName,
  validatePhone,
} from "../utils/validators.js";

interface ExternalPatient {
  id: unknown;
  name: unknown;
  age: unknown;
  cpf: unknown;
  phone?: unknown;
  email?: unknown;
  symptoms: unknown;
  arrivalDate: unknown;
  priority: unknown;
  status: unknown;
  attended?: unknown;
}

const delay = async (milliseconds: number): Promise<void> =>
  new Promise((resolvePromise) => setTimeout(resolvePromise, milliseconds));

/**
 * Serialização pura do relatório, separada de `sendReportToApi` para poder
 * ser testada diretamente (o payload real, não apenas seu tamanho em bytes).
 */
export const serializeReport = (report: AttendanceReport): string => JSON.stringify(report);

export async function loadPatientsFromApi(
  filePath = resolve(process.cwd(), "data", "patients.json"),
  delayMilliseconds = 50,
): Promise<Patient[]> {
  try {
    await delay(delayMilliseconds);
    const content = await readFile(filePath, "utf8");
    const parsed: unknown = JSON.parse(content);
    if (!Array.isArray(parsed)) throw new Error("A resposta deve ser uma lista.");

    return parsed.map((raw: unknown, index: number) => {
      try {
        return convertExternalPatient(raw);
      } catch (error: unknown) {
        const reason = error instanceof Error ? error.message : "erro desconhecido";
        throw new Error(`Paciente inválido no índice ${index}: ${reason}`);
      }
    });
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "erro desconhecido";
    throw new Error(`Falha ao carregar pacientes da API simulada: ${reason}`);
  }
}

export async function sendReportToApi(
  report: AttendanceReport,
  delayMilliseconds = 50,
): Promise<ApiResponse> {
  try {
    const payload = serializeReport(report);
    await delay(delayMilliseconds);
    if (report.total < 0 || report.attended > report.total) {
      throw new Error("Relatório inconsistente.");
    }
    return {
      success: true,
      message: `Relatório com ${report.total} paciente(s) enviado com sucesso (${payload.length} bytes).`,
      sentAt: new Date().toISOString(),
    };
  } catch (error: unknown) {
    const reason = error instanceof Error ? error.message : "erro desconhecido";
    return {
      success: false,
      message: `Falha no envio: ${reason}`,
      sentAt: new Date().toISOString(),
    };
  }
}

/**
 * Converte um registro externo `unknown` para `Patient` somente depois de
 * validar cada campo relevante. Dados externos nunca são tratados como
 * confiáveis por meio de `as Patient`/`as Priority`/`as PatientStatus`.
 */
function convertExternalPatient(raw: unknown): Patient {
  if (typeof raw !== "object" || raw === null) {
    throw new Error("Registro externo não é um objeto.");
  }
  const item = raw as ExternalPatient;

  if (!isNonEmptyString(item.id)) {
    throw new Error("ID é obrigatório e não pode ser vazio.");
  }
  const id = item.id.trim();

  if (typeof item.name !== "string" || !validateName(item.name)) {
    throw new Error("Nome inválido.");
  }
  const name = item.name.trim();

  if (typeof item.age !== "number" || !validateAge(item.age)) {
    throw new Error("Idade inválida.");
  }
  const age = item.age;

  if (typeof item.cpf !== "string" || !validateCpf(item.cpf)) {
    throw new Error("CPF inválido.");
  }
  const cpf = item.cpf;

  if (!isSymptomList(item.symptoms)) {
    throw new Error("Lista de sintomas inválida ou vazia.");
  }
  const symptoms = item.symptoms;

  if (!isParsableDate(item.arrivalDate)) {
    throw new Error("Data de chegada inválida.");
  }
  const arrivalDate =
    item.arrivalDate instanceof Date ? item.arrivalDate : new Date(item.arrivalDate as string);

  if (typeof item.priority !== "string" || !isPriority(item.priority)) {
    throw new Error("Prioridade desconhecida.");
  }
  const priority: Priority = item.priority;

  if (!isPatientStatus(item.status)) {
    throw new Error("Status desconhecido.");
  }
  const status: PatientStatus = item.status;

  if (!isConsistentAttendedFlag(status, item.attended)) {
    throw new Error("Combinação contraditória entre status e attended.");
  }

  if (item.phone !== undefined && (typeof item.phone !== "string" || !validatePhone(item.phone))) {
    throw new Error("Telefone inválido.");
  }
  if (item.email !== undefined && (typeof item.email !== "string" || !validateEmail(item.email))) {
    throw new Error("E-mail inválido.");
  }

  const patient: Patient = {
    id,
    name,
    age,
    cpf,
    symptoms,
    arrivalDate,
    priority,
    status,
    ...(typeof item.phone === "string" ? { phone: item.phone } : {}),
    ...(typeof item.email === "string" ? { email: item.email } : {}),
  };

  if (!isValidPatient(patient)) {
    throw new Error("Paciente convertido não passou na validação final.");
  }
  return patient;
}
