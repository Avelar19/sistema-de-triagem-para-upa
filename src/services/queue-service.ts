import { PRIORITIES } from "../constants/priorities.js";
import type { Patient, Priority } from "../models/patient.js";
import { compareDates } from "../utils/date-utils.js";
import type { PatientService } from "./patient-service.js";
import type { PriorityHistoryService } from "./priority-history-service.js";

export class QueueService {
  private queueIds: string[] = [];

  public constructor(
    private readonly patients: PatientService,
    private readonly history: PriorityHistoryService,
  ) {}

  public add(patientId: string): Patient[] {
    const patient = this.patients.getById(patientId);
    if (!patient) throw new Error("Paciente não encontrado.");
    if (patient.status !== "WAITING") {
      throw new Error("Apenas pacientes aguardando podem entrar na fila.");
    }
    if (!this.queueIds.some((id) => id === patientId)) {
      this.queueIds = [...this.queueIds, patientId];
    }
    return this.list();
  }

  public remove(patientId: string): boolean {
    const originalLength = this.queueIds.length;
    this.queueIds = this.queueIds.filter((id) => id !== patientId);
    return this.queueIds.length < originalLength;
  }

  public list(): Patient[] {
    this.removeInactive();
    return this.queueIds
      .map((id) => this.patients.getById(id))
      .filter((patient): patient is Patient => patient !== undefined)
      .sort(comparePatients);
  }

  public getNext(): Patient | undefined {
    return this.list()[0];
  }

  public startNext(): Patient | undefined {
    const next = this.getNext();
    if (!next) return undefined;
    this.remove(next.id);
    return this.patients.updateStatus(next.id, "IN_ATTENDANCE");
  }

  public finish(patientId: string): Patient {
    const patient = this.patients.getById(patientId);
    if (!patient) throw new Error("Paciente não encontrado.");
    if (patient.status !== "IN_ATTENDANCE") {
      throw new Error("O paciente não está em atendimento.");
    }
    this.remove(patientId);
    return this.patients.markAsAttended(patientId);
  }

  public cancel(patientId: string): Patient {
    this.remove(patientId);
    return this.patients.cancel(patientId);
  }

  /**
   * Só pacientes aguardando (`WAITING`) podem ser reclassificados. Pacientes
   * em atendimento, já atendidos ou cancelados mantêm a prioridade final:
   * nem o paciente, nem a fila, nem o histórico são alterados nesses casos.
   */
  public changePriority(
    patientId: string,
    newPriority: Priority,
    reason: string,
  ): Patient {
    const patient = this.patients.getById(patientId);
    if (!patient) throw new Error("Paciente não encontrado.");
    if (patient.status !== "WAITING") {
      throw new Error(
        "Somente pacientes aguardando atendimento podem ter a prioridade alterada.",
      );
    }
    this.history.record(patientId, patient.priority, newPriority, reason);
    return this.patients.updatePriority(patientId, newPriority);
  }

  public getPosition(patientId: string): number | undefined {
    const index = this.list().findIndex((patient) => patient.id === patientId);
    return index >= 0 ? index + 1 : undefined;
  }

  private removeInactive(): void {
    this.queueIds = this.queueIds.filter((id) => {
      const patient = this.patients.getById(id);
      return patient?.status === "WAITING";
    });
  }
}

function comparePatients(first: Patient, second: Patient): number {
  const priorityDifference =
    PRIORITIES[second.priority].level - PRIORITIES[first.priority].level;
  return priorityDifference || compareDates(first.arrivalDate, second.arrivalDate);
}
