export type Priority = "RED" | "ORANGE" | "YELLOW" | "GREEN" | "BLUE";

export type PatientStatus =
  | "WAITING"
  | "IN_ATTENDANCE"
  | "ATTENDED"
  | "CANCELLED";

export interface Patient {
  readonly id: string;
  name: string;
  age: number;
  cpf: string;
  phone?: string;
  email?: string;
  symptoms: string[];
  arrivalDate: Date;
  priority: Priority;
  status: PatientStatus;
}

export interface PriorityChange {
  readonly id: string;
  patientId: string;
  previousPriority: Priority;
  newPriority: Priority;
  reason: string;
  changedAt: Date;
}

export type CreatePatientInput = Omit<Patient, "id" | "arrivalDate" | "status">;

export type UpdatePatientInput = Partial<
  Pick<Patient, "name" | "phone" | "email" | "symptoms">
>;

export type PatientSummary = Pick<
  Patient,
  "id" | "name" | "priority" | "status"
>;

export type ReadonlyPatient = Readonly<Patient>;
export type PriorityStatistics = Record<Priority, number>;

export interface AttendanceReport {
  total: number;
  waiting: number;
  inAttendance: number;
  attended: number;
  cancelled: number;
  attendedPercentage: number;
  averageAge: number;
  byPriority: PriorityStatistics;
  longestWaitingPatient?: PatientSummary;
  queueDescription: string;
  text: string;
}

export interface ApiResponse {
  success: boolean;
  message: string;
  sentAt: string;
}
