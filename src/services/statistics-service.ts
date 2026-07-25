import { PRIORITY_ORDER, PRIORITIES } from "../constants/priorities.js";
import type {
  AttendanceReport,
  PatientStatus,
  Priority,
  PriorityStatistics,
  ReadonlyPatient,
} from "../models/patient.js";
import { formatDate } from "../utils/date-utils.js";

export class StatisticsService {
  public countByPriority(patients: readonly ReadonlyPatient[]): PriorityStatistics {
    const initial: PriorityStatistics = {
      RED: 0,
      ORANGE: 0,
      YELLOW: 0,
      GREEN: 0,
      BLUE: 0,
    };
    return patients.reduce<PriorityStatistics>(
      (counts, patient) => ({
        ...counts,
        [patient.priority]: counts[patient.priority] + 1,
      }),
      initial,
    );
  }

  public averageAge(patients: readonly ReadonlyPatient[]): number {
    if (patients.length === 0) return 0;
    const totalAge = patients.reduce((sum, patient) => sum + patient.age, 0);
    return Number((totalAge / patients.length).toFixed(1));
  }

  public hasRedPriority(patients: readonly ReadonlyPatient[]): boolean {
    return patients.some((patient) => patient.priority === "RED");
  }

  public hasWaitingPatients(patients: readonly ReadonlyPatient[]): boolean {
    return patients.some((patient) => patient.status === "WAITING");
  }

  public findLongestWaiting(
    patients: readonly ReadonlyPatient[],
  ): ReadonlyPatient | undefined {
    return patients
      .filter((patient) => patient.status === "WAITING")
      .reduce<ReadonlyPatient | undefined>(
        (oldest, patient) =>
          !oldest || patient.arrivalDate < oldest.arrivalDate ? patient : oldest,
        undefined,
      );
  }

  public describeQueue(queue: readonly ReadonlyPatient[]): string {
    return queue
      .map(
        (patient, index) =>
          `${index + 1}º ${patient.name} (${PRIORITIES[patient.priority].name}, chegada ${formatDate(patient.arrivalDate)})`,
      )
      .join(" | ");
  }

  public generateReport(
    patients: readonly ReadonlyPatient[],
    queue: readonly ReadonlyPatient[] = patients.filter(
      (patient) => patient.status === "WAITING",
    ),
  ): AttendanceReport {
    const byPriority = this.countByPriority(patients);
    const countStatus = (status: PatientStatus): number =>
      patients.filter((patient) => patient.status === status).length;
    const attended = countStatus("ATTENDED");
    const longest = this.findLongestWaiting(patients);
    const lines: string[] = [
      `Total de pacientes: ${patients.length}`,
      `Aguardando atendimento: ${countStatus("WAITING")}`,
      `Em atendimento: ${countStatus("IN_ATTENDANCE")}`,
      `Atendidos: ${attended}`,
      `Cancelados: ${countStatus("CANCELLED")}`,
      ...PRIORITY_ORDER.map(
        (priority) =>
          `Prioridade ${REPORT_PRIORITY_NAMES[priority]}: ${byPriority[priority]}`,
      ),
      `Idade média: ${this.averageAge(patients)} anos`,
      this.hasWaitingPatients(patients)
        ? "Há pacientes aguardando atendimento."
        : "Não há pacientes aguardando atendimento.",
    ];

    return {
      total: patients.length,
      waiting: countStatus("WAITING"),
      inAttendance: countStatus("IN_ATTENDANCE"),
      attended,
      cancelled: countStatus("CANCELLED"),
      attendedPercentage:
        patients.length === 0 ? 0 : Number(((attended / patients.length) * 100).toFixed(1)),
      averageAge: this.averageAge(patients),
      byPriority,
      ...(longest
        ? {
            longestWaitingPatient: {
              id: longest.id,
              name: longest.name,
              priority: longest.priority,
              status: longest.status,
            },
          }
        : {}),
      queueDescription: this.describeQueue(queue),
      text: lines.join("\n"),
    };
  }

  public listByPriority(
    patients: readonly ReadonlyPatient[],
    priority: Priority,
  ): ReadonlyPatient[] {
    return patients.filter((patient) => patient.priority === priority);
  }
}

const REPORT_PRIORITY_NAMES: Readonly<Record<Priority, string>> = {
  RED: "vermelha",
  ORANGE: "laranja",
  YELLOW: "amarela",
  GREEN: "verde",
  BLUE: "azul",
};
