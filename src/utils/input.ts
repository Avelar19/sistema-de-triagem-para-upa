import type { Interface } from "node:readline/promises";

export async function askRequired(
  terminal: Interface,
  label: string,
): Promise<string> {
  const answer = (await terminal.question(label)).trim();
  if (!answer) throw new Error("Este campo é obrigatório.");
  return answer;
}

export async function askOptional(
  terminal: Interface,
  label: string,
): Promise<string | undefined> {
  const answer = (await terminal.question(label)).trim();
  return answer || undefined;
}

export async function askNumber(
  terminal: Interface,
  label: string,
): Promise<number> {
  const value = Number(await askRequired(terminal, label));
  if (!Number.isFinite(value)) throw new Error("Informe um número válido.");
  return value;
}
