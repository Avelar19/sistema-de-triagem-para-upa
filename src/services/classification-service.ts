import { match } from "ts-pattern";
import type { PatientStatus, Priority } from "../models/patient.js";

const SYMPTOM_LEVELS: Readonly<Record<Priority, readonly string[]>> = {
  RED: ["inconsciente", "sem respirar", "parada", "sangramento intenso"],
  ORANGE: ["falta de ar intensa", "confusão", "dor muito forte", "convulsão"],
  YELLOW: ["febre alta", "dor moderada", "vômitos persistentes", "desidratação"],
  GREEN: ["febre baixa", "dor leve", "tosse", "náusea"],
  BLUE: ["renovação de receita", "curativo simples", "sem sintomas"],
};

const LEVEL_ORDER: readonly Priority[] = ["RED", "ORANGE", "YELLOW", "GREEN", "BLUE"];

export function classifyRisk(symptoms: readonly string[], age = 18): Priority {
  let detected: Priority = "BLUE";

  for (const symptom of symptoms) {
    const normalized = symptom.toLocaleLowerCase("pt-BR").trim();
    for (const priority of LEVEL_ORDER) {
      if (SYMPTOM_LEVELS[priority].some((term) => normalized.includes(term))) {
        if (LEVEL_ORDER.indexOf(priority) < LEVEL_ORDER.indexOf(detected)) {
          detected = priority;
        }
        break;
      }
    }
  }

  if (detected === "RED" || detected === "ORANGE") return detected;

  switch (detected) {
    case "YELLOW":
      return age < 2 || age >= 80 ? "ORANGE" : "YELLOW";
    case "GREEN":
      return age < 2 || age >= 80 ? "YELLOW" : "GREEN";
    case "BLUE":
      return symptoms.length ? "BLUE" : "BLUE";
    default:
      return detected;
  }
}

export function getStatusMessage(status: PatientStatus): string {
  return match(status)
    .with("WAITING", () => "Paciente aguardando atendimento")
    .with("IN_ATTENDANCE", () => "Paciente em atendimento")
    .with("ATTENDED", () => "Paciente atendido")
    .with("CANCELLED", () => "Atendimento cancelado")
    .exhaustive();
}
