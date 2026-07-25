import { randomUUID } from "node:crypto";
import type { Priority, PriorityChange } from "../models/patient.js";

export class PriorityHistoryService {
  private changes: PriorityChange[] = [];

  public record(
    patientId: string,
    previousPriority: Priority,
    newPriority: Priority,
    reason: string,
    changedAt = new Date(),
  ): PriorityChange {
    if (!reason.trim()) throw new Error("A justificativa é obrigatória.");
    if (previousPriority === newPriority) {
      throw new Error("A nova prioridade deve ser diferente da atual.");
    }
    const change: PriorityChange = {
      id: randomUUID(),
      patientId,
      previousPriority,
      newPriority,
      reason: reason.trim(),
      changedAt: new Date(changedAt),
    };
    this.changes = [...this.changes, change];
    return { ...change, changedAt: new Date(change.changedAt) };
  }

  public listByPatient(patientId: string): PriorityChange[] {
    return this.changes
      .filter((change) => change.patientId === patientId)
      .map(cloneChange);
  }

  public listAll(): PriorityChange[] {
    return this.changes.map(cloneChange);
  }
}

const cloneChange = (change: PriorityChange): PriorityChange => ({
  ...change,
  changedAt: new Date(change.changedAt),
});
