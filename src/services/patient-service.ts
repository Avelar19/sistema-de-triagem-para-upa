import { randomUUID } from "node:crypto";
import type {
  CreatePatientInput,
  Patient,
  PatientStatus,
  Priority,
  UpdatePatientInput,
} from "../models/patient.js";
import {
  assertValidPatient,
  validateCreatePatient,
  validateEmail,
  validateName,
  validatePhone,
} from "../utils/validators.js";

export class PatientService {
  private patients: Patient[];

  public constructor(initialPatients: readonly Patient[] = []) {
    this.patients = initialPatients.map(clonePatient);
  }

  public create(input: CreatePatientInput, arrivalDate = new Date()): Patient {
    validateCreatePatient(input);
    if (this.findByCpf(input.cpf)) throw new Error("CPF já cadastrado.");

    const patient: Patient = {
      ...input,
      id: randomUUID(),
      name: input.name.trim(),
      cpf: input.cpf.replace(/\D/g, ""),
      symptoms: input.symptoms.map((symptom) => symptom.trim()).filter(Boolean),
      arrivalDate: new Date(arrivalDate),
      status: "WAITING",
    };
    this.patients = [...this.patients, patient];
    return clonePatient(patient);
  }

  /**
   * Importa um lote de pacientes de forma atômica: primeiro valida cada
   * paciente semanticamente (mesmo que a tipagem estática já garanta
   * `Patient`, um consumidor JavaScript ou uma tipagem contornada em tempo
   * de execução poderia entregar um objeto inválido), depois valida
   * unicidade de ID e CPF (no próprio lote e contra os já cadastrados) e só
   * então incorpora todos os registros. Nenhum registro é adicionado se
   * qualquer um do lote for semanticamente inválido ou duplicado.
   */
  public addMany(patients: readonly Patient[]): Patient[] {
    patients.forEach((candidate, index) => {
      assertValidPatient(candidate, `Paciente do lote de importação (índice ${index})`);
    });

    const seenIds = new Set<string>();
    const seenCpfs = new Set<string>();

    for (const candidate of patients) {
      if (seenIds.has(candidate.id)) {
        throw new Error(`ID duplicado no lote de importação: ${candidate.id}`);
      }
      seenIds.add(candidate.id);

      const normalizedCpf = candidate.cpf.replace(/\D/g, "");
      if (seenCpfs.has(normalizedCpf)) {
        throw new Error(`CPF duplicado no lote de importação: ${candidate.cpf}`);
      }
      seenCpfs.add(normalizedCpf);

      if (this.patients.some((existing) => existing.id === candidate.id)) {
        throw new Error(`ID já cadastrado no sistema: ${candidate.id}`);
      }
      if (
        this.patients.some(
          (existing) => existing.cpf.replace(/\D/g, "") === normalizedCpf,
        )
      ) {
        throw new Error(`CPF já cadastrado no sistema: ${candidate.cpf}`);
      }
    }

    const added = patients.map(clonePatient);
    this.patients = [...this.patients, ...added];
    return added.map(clonePatient);
  }

  public getById(id: string): Patient | undefined {
    const patient = this.patients.find((item) => item.id === id);
    return patient ? clonePatient(patient) : undefined;
  }

  public findByCpf(cpf: string): Patient | undefined {
    const normalized = cpf.replace(/\D/g, "");
    const patient = this.patients.find(
      (item) => item.cpf.replace(/\D/g, "") === normalized,
    );
    return patient ? clonePatient(patient) : undefined;
  }

  public listAll(): Patient[] {
    return this.patients.map(clonePatient);
  }

  public update(id: string, changes: UpdatePatientInput): Patient {
    const current = this.requirePatient(id);
    if (changes.name !== undefined && !validateName(changes.name)) {
      throw new Error("Nome inválido.");
    }
    if (changes.phone !== undefined && !validatePhone(changes.phone)) {
      throw new Error("Telefone inválido.");
    }
    if (changes.email !== undefined && !validateEmail(changes.email)) {
      throw new Error("E-mail inválido.");
    }
    if (
      changes.symptoms !== undefined &&
      !changes.symptoms.some((symptom) => symptom.trim())
    ) {
      throw new Error("Informe pelo menos um sintoma.");
    }

    const updated: Patient = {
      ...current,
      ...changes,
      symptoms: changes.symptoms
        ? changes.symptoms.map((symptom) => symptom.trim()).filter(Boolean)
        : current.symptoms,
    };
    this.replace(updated);
    return clonePatient(updated);
  }

  public updateStatus(id: string, status: PatientStatus): Patient {
    const current = this.requirePatient(id);
    const updated: Patient = { ...current, status };
    this.replace(updated);
    return clonePatient(updated);
  }

  public updatePriority(id: string, priority: Priority): Patient {
    const current = this.requirePatient(id);
    const updated = { ...current, priority };
    this.replace(updated);
    return clonePatient(updated);
  }

  public markAsAttended(id: string): Patient {
    return this.updateStatus(id, "ATTENDED");
  }

  public cancel(id: string): Patient {
    const current = this.requirePatient(id);
    if (current.status === "ATTENDED") {
      throw new Error("Um atendimento finalizado não pode ser cancelado.");
    }
    return this.updateStatus(id, "CANCELLED");
  }

  /**
   * Lista pacientes, opcionalmente filtrando por prioridade. Demonstra um
   * parâmetro opcional real (R02): quando omitido, retorna todos.
   */
  public listPatients(priority?: Priority): Patient[] {
    const all = this.listAll();
    if (!priority) return all;
    return all.filter((patient) => patient.priority === priority);
  }

  public listByStatus(status: PatientStatus): Patient[] {
    return this.patients.filter((item) => item.status === status).map(clonePatient);
  }

  private requirePatient(id: string): Patient {
    const patient = this.patients.find((item) => item.id === id);
    if (!patient) throw new Error("Paciente não encontrado.");
    return patient;
  }

  private replace(updated: Patient): void {
    this.patients = this.patients.map((item) =>
      item.id === updated.id ? updated : item,
    );
  }
}

function clonePatient(patient: Patient): Patient {
  return {
    ...patient,
    symptoms: [...patient.symptoms],
    arrivalDate: new Date(patient.arrivalDate),
  };
}
