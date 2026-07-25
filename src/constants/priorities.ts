import type { Priority } from "../models/patient.js";

export interface PriorityDetails {
  readonly name: string;
  readonly level: number;
  readonly description: string;
  readonly maximumWaitMinutes: number;
}

export const PRIORITIES = {
  RED: {
    name: "Vermelho",
    level: 5,
    description: "Emergência: atendimento imediato",
    maximumWaitMinutes: 0,
  },
  ORANGE: {
    name: "Laranja",
    level: 4,
    description: "Muito urgente",
    maximumWaitMinutes: 10,
  },
  YELLOW: {
    name: "Amarelo",
    level: 3,
    description: "Urgente",
    maximumWaitMinutes: 60,
  },
  GREEN: {
    name: "Verde",
    level: 2,
    description: "Pouco urgente",
    maximumWaitMinutes: 120,
  },
  BLUE: {
    name: "Azul",
    level: 1,
    description: "Não urgente",
    maximumWaitMinutes: 240,
  },
} as const satisfies Record<Priority, PriorityDetails>;

export const PRIORITY_ORDER: readonly Priority[] = [
  "RED",
  "ORANGE",
  "YELLOW",
  "GREEN",
  "BLUE",
];

export function isPriority(value: string): value is Priority {
  return PRIORITY_ORDER.some((priority) => priority === value);
}
